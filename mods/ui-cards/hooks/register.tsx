import type { Register } from 'claude-code'
import { digest, groupPieces, hasCard, isClean, parseOutput, splitAll, type Card } from './parse'
import { availableViews, defaultView, tableCard, type TableData, type View } from './table'
import type { Vars } from './expr'
import { bump, defaults, series, type Sim } from './sim'
import { fmtNum } from './num'
import { altText, availPx, cardWidth, chartSvg, trackSvg } from './svg'

interface BashOut {
  stdout?: string
  stderr?: string
}

const MAX_CARDS = 50
const HINT = `Format: use the smallest that fits: one line, a list, a table, then a chart. The UI draws any markdown table of numbers as a switchable chart, so just write the table. What-if: ':::sim Title | unit' with 'x=label min..max', 'param=default min..max [step s]', 'y=formula' (+ - * / ^ sqrt min max ln exp), closed by ':::'. Keep prose short.`
const AMBER = '#e5a13a'
const BIG_STEPS = 5
const SIDE_BY_SIDE_PX = 900
const CHART_SHARE = 0.5
const VIEW_LABEL: Record<View, string> = { table: 'Table', bar: 'Bar', pie: 'Pie', line: 'Line' }
const cards = new Map<string, Card>()
const tables = new Map<string, { view: View; col: number }>()
const sims = new Map<string, Vars>()

function valuesOf(key: string, sim: Sim): Vars {
  return { ...defaults(sim), ...sims.get(key) }
}

function remember(id: string, card: Card): void {
  cards.set(id, card)
  if (cards.size > MAX_CARDS) {
    const oldest = cards.keys().next().value
    if (oldest !== undefined) cards.delete(oldest)
  }
}

export const register: Register = (on) => {
  on('session.start', async ($, e, next) => {
    cards.clear()
    return next(e)
  }).catch(($, e, next) => next(e))

  on('prompt.compose', async ($, e, next) => {
    const r = await next(e)
    return { sections: [...r.sections, { id: 'ui-cards:charts', text: HINT, scope: 'session' }] }
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'Bash' }, async ($, e, next) => {
    const ran = await next(e)
    try {
      if (ran.deny !== undefined || ran.isError === true || !ran.result) return ran
      const out: BashOut = ran.result
      const text = out.stdout ?? ''
      const card = parseOutput(text)
      if (!card || !isClean(card)) return ran
      remember(e.tool_use_id, card)
      return { ...ran, result: { ...ran.result, stdout: digest(card) } }
    } catch {
      return ran
    }
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AssistantMessage' }, async ($, e, next) => {
    try {
      if (e.props.isSummary) return next(e)
      const pieces = splitAll(e.props.text)
      if (!hasCard(pieces)) return next(e)
      const ui = $.ui.resolve(e)
      if (!('Svg' in ui)) return next(e)
      const { Box, Button, Markdown, Svg, Text } = ui
      const groups = groupPieces(pieces)
      const press = (key: string, sim: Sim, name: string, steps: number): void => {
        sims.set(key, bump(sim, valuesOf(key, sim), name, steps))
        $.ui.invalidate('ui.render')
      }
      const reset = (key: string): void => {
        sims.delete(key)
        $.ui.invalidate('ui.render')
      }
      const columns = e.viewport?.columns
      const simView = (key: string, sim: Sim, i: number) => {
        const values = valuesOf(key, sim)
        const avail = availPx(columns)
        const sideBySide = avail >= SIDE_BY_SIDE_PX
        const chartWidth = sideBySide ? Math.round(avail * CHART_SHARE) : cardWidth(columns, 1)
        const isChanged = sim.params.some((p) => values[p.name] !== p.value)
        const card = series(sim, values)
        return (
          <Box key={`s${i}`} flexDirection="row" flexWrap="wrap" columnGap="lg" rowGap="lg" alignItems="flex-start">
            <Svg source={chartSvg(card, chartWidth, !sims.has(key))} alt={altText(card)} />
            <Box flexDirection="column" gap="md" borderStyle="round" borderDimColor paddingX="lg" paddingY="md">
              {sim.params.map((p) => {
                const v = values[p.name] ?? p.value
                const moved = v !== p.value
                const id = `${key}-${p.name}`
                return (
                  <Box key={id} flexDirection="row" columnGap="md" alignItems="center">
                    <Box width={11}>
                      <Text bold={moved} color={moved ? AMBER : undefined}>
                        {p.name}
                      </Text>
                    </Box>
                    <Button key={`${id}-bd`} label="«" onPress={() => press(key, sim, p.name, -BIG_STEPS)} />
                    <Button key={`${id}-d`} label="‹" onPress={() => press(key, sim, p.name, -1)} />
                    <Box width={10} justifyContent="center">
                      <Text bold tabular>
                        {fmtNum(v)}
                      </Text>
                    </Box>
                    <Button key={`${id}-u`} label="›" onPress={() => press(key, sim, p.name, 1)} />
                    <Button key={`${id}-bu`} label="»" onPress={() => press(key, sim, p.name, BIG_STEPS)} />
                    <Svg source={trackSvg(v, p.min, p.max, p.value)} alt={`${p.name} ${v}, range ${p.min} to ${p.max}`} />
                  </Box>
                )
              })}
              <Button key={`${key}-reset`} label={isChanged ? 'Reset to initial' : 'At initial values'} dimColor={!isChanged} onPress={() => reset(key)} />
            </Box>
          </Box>
        )
      }
      const tableView = (key: string, t: TableData, i: number) => {
        const st = tables.get(key)
        const col = Math.min(st?.col ?? 0, t.cols.length - 1)
        const views = availableViews(t, col)
        const wanted = st?.view ?? defaultView(t, col)
        const view: View = views.includes(wanted) ? wanted : 'table'
        const choose = (to: { view?: View; col?: number }): void => {
          tables.set(key, { view: to.view ?? view, col: to.col ?? col })
          $.ui.invalidate('ui.render')
        }
        const card = view === 'table' ? null : tableCard(t, col, view)
        return (
          <Box key={`b${i}`} flexDirection="column" gap="sm">
            <Box flexDirection="row" flexWrap="wrap" columnGap="sm" rowGap="sm" alignItems="center">
              {views.map((v) => (
                <Button key={`${key}-${v}`} label={`${v === view ? '● ' : ''}${VIEW_LABEL[v]}`} onPress={() => choose({ view: v })} />
              ))}
              {t.cols.length > 1 &&
                t.cols.map((c, ci) => (
                  <Button key={`${key}-c${ci}`} label={`${ci === col ? '● ' : ''}${c.name || `col ${ci + 1}`}`} dimColor={ci !== col} onPress={() => choose({ col: ci })} />
                ))}
            </Box>
            {card ? <Svg source={chartSvg(card, cardWidth(columns, 1), true)} alt={altText(card)} /> : <Markdown text={t.raw} />}
          </Box>
        )
      }
      return (
        <Box gap="md">
          {groups.map((g, i) =>
            g.type === 'text' ? (
              <Markdown key={`t${i}`} text={g.text} />
            ) : g.type === 'sim' ? (
              simView(g.key, g.sim, i)
            ) : g.type === 'table' ? (
              tableView(g.key, g.table, i)
            ) : (
              <Box key={`r${i}`} flexDirection="row" flexWrap="wrap" columnGap="md" rowGap="md">
                {g.cards.map((c, j) => (
                  <Svg key={`c${i}-${j}`} source={chartSvg(c, cardWidth(columns, g.cards.length), true)} alt={altText(c)} />
                ))}
              </Box>
            ),
          )}
        </Box>
      )
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'ToolResult' }, async ($, e, next) => {
    try {
      const card = cards.get(e.props.tool_use_id)
      if (!card || e.props.tool !== 'Bash') return next(e)
      const ui = $.ui.resolve(e)
      if (!('Svg' in ui)) return next(e)
      const { Box, Svg } = ui
      return (
        <Box gap="sm">
          <Svg source={chartSvg(card, cardWidth(e.viewport?.columns, 1), true)} alt={altText(card)} />
          {await next(e)}
        </Box>
      )
    } catch {
      return next(e)
    }
  }).catch(($, e, next) => next(e))
}
