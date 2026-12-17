import type { Register } from 'claude-code'

const CANDIDATES = ['.claude/skills/narrate/speak.js', 'ai-dev-kit/skills/addons/narrate.speak.js']
const START_TIMEOUT_MS = 8000
const CONTROL_TIMEOUT_MS = 5000
const COMPACT_COLUMNS = 64
const CHROME = 0
const TITLE_GAP = 3
const VALUE_GAP = 2
const ICON_CELLS = 3

type Dd = '' | 'speed' | 'pitch' | 'vol' | 'voice'
type Key = 'speed' | 'pitch' | 'vol' | 'voice'

interface Choice {
  label: string
  flag: string
  width: number
  suffix: string
  values: string[]
}

const CHOICES: Record<Key, Choice> = {
  speed: { label: 'Speed', flag: '--speed', width: 8, suffix: '×', values: ['0.8', '1', '1.1', '1.5', '2'] },
  pitch: { label: 'Pitch', flag: '--pitch', width: 10, suffix: '', values: ['-4', '-2', '0', '2', '4'] },
  vol: { label: 'Volume', flag: '--volume', width: 8, suffix: '%', values: ['25', '50', '75', '100'] },
  voice: { label: 'Voice', flag: '--voice', width: 10, suffix: '', values: ['female', 'male'] },
}
const KEYS: Key[] = ['speed', 'pitch', 'vol', 'voice']

interface Host {
  env: { get: (name: string) => Promise<string | undefined> }
  fs: { exists: (path: string) => Promise<boolean> }
  session: { root: () => Promise<string> }
}

const state = {
  script: '',
  muted: false,
  paused: false,
  dd: '' as Dd,
  menuOpen: false,
  vol: '100',
  speed: '1',
  pitch: '0',
  voice: 'female',
}

async function findScript($: Host): Promise<string> {
  if (state.script) return state.script
  const home = await $.env.get('USERPROFILE')
  const root = await $.session.root()
  for (const p of [`${home}/.claude/skills/narrate/speak.js`, ...CANDIDATES.map((c) => `${root}/${c}`)]) {
    if (await $.fs.exists(p)) {
      state.script = p
      return p
    }
  }
  return ''
}

function pick(text: string, name: string, fallback: string): string {
  const m = new RegExp(`${name} (-?[0-9.]+|[a-z]+)`).exec(text)
  return m?.[1] ?? fallback
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    state.script = ''
    state.paused = false
    state.dd = ''
    state.menuOpen = false
    const script = await findScript($)
    if (script) {
      try {
        const out = await $.process.run(['node', script, '--status'], { timeoutMs: CONTROL_TIMEOUT_MS })
        state.muted = /\bmuted\b/i.test(out.stdout)
        state.vol = pick(out.stdout, 'volume', state.vol)
        state.speed = pick(out.stdout, 'speed', state.speed)
        state.pitch = pick(out.stdout, 'pitch', state.pitch)
        state.voice = pick(out.stdout, 'voice', state.voice)
      } catch {
        state.muted = false
      }
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    try {
      if (e.isAborted || e.reason !== 'answer' || e.answer.trim() === '') return result
      const script = await findScript($)
      if (!script) return result
      const info = await $.session.info()
      const input = JSON.stringify({ hook_event_name: 'Stop', transcript_path: info.transcriptPath })
      await $.process.run(['node', script], { stdin: input, timeoutMs: START_TIMEOUT_MS })
    } catch {
      return result
    }
    return result
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    try {
      if (e.props.hasSurvey) return next(e)
      const script = await findScript($)
      if (!script) return next(e)
      const { Box, Button, Text } = $.ui.resolve(e)
      const redraw = (): void => $.ui.invalidate('ui.render')
      const run = async (...args: string[]): Promise<void> => {
        try {
          await $.process.run(['node', script, ...args], { timeoutMs: CONTROL_TIMEOUT_MS })
        } catch {
          return
        }
      }
      const toggleMenu = (): void => {
        state.menuOpen = !state.menuOpen
        state.dd = ''
        redraw()
      }
      const toggleMute = async (): Promise<void> => {
        state.muted = !state.muted
        redraw()
        await run(state.muted ? '--mute' : '--unmute')
      }
      const togglePause = async (): Promise<void> => {
        state.paused = !state.paused
        redraw()
        await run(state.paused ? '--pause' : '--resume')
      }
      const stop = async (): Promise<void> => {
        state.paused = false
        redraw()
        await run('--stop')
      }
      const openDd = (k: Key) => (): void => {
        state.dd = state.dd === k ? '' : k
        redraw()
      }
      const choose = (k: Key, v: string) => (): void => {
        state[k] = v
        state.dd = ''
        redraw()
        void run(CHOICES[k].flag, v)
      }
      const flat = (id: string, label: string, onPress: () => void | Promise<void>) => (
        <Button plain key={id} label={label} onPress={onPress} />
      )
      const fixed = (id: string, cells: number, child: JSX.Element) => (
        <Box key={`f-${id}`} width={cells + CHROME} flexDirection="column" alignItems="stretch">
          {child}
        </Box>
      )
      const chip = (k: Key) => {
        const text = k === 'pitch' ? `Pitch ${state[k]}` : `${state[k]}${CHOICES[k].suffix}`
        const label = `${text} ${state.dd === k ? '▴' : '▾'}`
        return flat(k, label, openDd(k))
      }
      const playButton = fixed('play', ICON_CELLS, flat('play', '▶', () => run('--play')))
      const pauseButton = fixed('pause', ICON_CELLS, flat('pause', state.paused ? '▷' : '❚❚', togglePause))
      const stopButton = fixed('stop', ICON_CELLS, flat('stop', '■', stop))
      const muteButton = fixed('mute', ICON_CELLS, flat('mute', state.muted ? '🔇' : '🔊', toggleMute))
      const open = state.dd !== '' ? CHOICES[state.dd] : undefined
      const needed = open
        ? open.values.reduce((sum, v) => sum + v.length + CHROME + 1, 0) + (open.values.length - 1) * VALUE_GAP + open.label.length + TITLE_GAP + 2
        : 0
      const showTitle = needed <= (e.props.bodyColumns ?? needed)
      const choices = state.dd ? (
        <Box key="choices" flexDirection="row" flexWrap="wrap" alignItems="center" columnGap={TITLE_GAP} rowGap={1} paddingX={1}>
          {showTitle ? <Text dimColor>{`${CHOICES[state.dd].label}${CHOICES[state.dd].suffix ? ` ${CHOICES[state.dd].suffix}` : ''}`}</Text> : null}
          <Box key="values" flexDirection="row" flexWrap="wrap" columnGap={VALUE_GAP} rowGap={1}>
            {CHOICES[state.dd].values.map((v) => {
              const k = state.dd as Key
              return flat(`o-${k}-${v}`, state[k] === v ? `✓${v}` : v, choose(k, v))
            })}
          </Box>
        </Box>
      ) : null
      const wideRow = (
        <Box flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="sm">
          {playButton}
          {pauseButton}
          {stopButton}
          {muteButton}
          <Text dimColor>│</Text>
          {KEYS.map((k) => chip(k))}
        </Box>
      )
      const narrowRow = (
        <Box flexDirection="row" flexWrap="wrap" alignItems="center" columnGap="sm">
          {playButton}
          {fixed('menu', ICON_CELLS, flat('menu-btn', state.menuOpen ? '✕' : '☰', toggleMenu))}
          {state.menuOpen ? pauseButton : null}
          {state.menuOpen ? stopButton : null}
          {state.menuOpen ? muteButton : null}
          {state.menuOpen ? KEYS.map((k) => chip(k)) : null}
        </Box>
      )
      const isCompact = (e.viewport?.columns ?? COMPACT_COLUMNS + 1) < COMPACT_COLUMNS
      return (
        <Box>
          {await next(e)}
          <Box alignSelf="flex-start">{isCompact ? narrowRow : wideRow}</Box>
          {choices}
        </Box>
      )
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))
}
