import { expect, test } from 'claude-code/testing'
import { groupPieces, hasCard, splitAll } from '../hooks/parse'
import { availableViews, defaultView, splitTables, tableCard, type Chunk, type TableData } from '../hooks/table'
import { chartSvg } from '../hooks/svg'

const BAR = '| Area | Files |\n|---|---:|\n| Mod code | 6 |\n| Docs | 6 |\n| Registry | 2 |\n'
const MONTHS = '| Month | Revenue (£) |\n|---|---|\n| Jan | 1,200 |\n| Feb | 1,450 |\n| Mar | 1,900 |\n'
const SHARES = '| Source | Share |\n|---|---|\n| Search | 55% |\n| Direct | 30% |\n| Social | 15% |\n'

const tableOf = (md: string): TableData => {
  const c: Chunk | undefined = splitTables(md).find((x) => x.type === 'table')
  if (!c || c.type !== 'table') throw new Error('no table')
  return c.table
}

test('a numeric table is detected with its label column and numeric columns', () => {
  const t = tableOf(`Intro\n${BAR}Outro\n`)
  expect(t.labelHeader).toBe('Area')
  expect(t.labels).toEqual(['Mod code', 'Docs', 'Registry'])
  expect(t.cols[0]?.values).toEqual([6, 6, 2])
})

test('text around a table stays text; chunks keep their order', () => {
  const chunks = splitTables(`Intro\n${BAR}Outro\n`)
  expect(chunks.map((c) => c.type)).toEqual(['text', 'table', 'text'])
})

test('tables that are not numeric, too small or too long stay plain markdown', () => {
  expect(splitTables('| A | B |\n|---|---|\n| x | y |\n| z | w |\n').some((c) => c.type === 'table')).toBe(false)
  expect(splitTables('| A | B |\n|---|---|\n| x | 1 |\n').some((c) => c.type === 'table')).toBe(false)
  const long = ['| A | B |', '|---|---|', ...Array.from({ length: 13 }, (_, i) => `| r${i} | ${i} |`)].join('\n')
  expect(splitTables(long).some((c) => c.type === 'table')).toBe(false)
})

test('a table inside a code block is left alone', () => {
  const chunks = splitTables(`\`\`\`\n${BAR}\`\`\`\n`)
  expect(chunks.some((c) => c.type === 'table')).toBe(false)
})

test('the default view is chosen by code: line for time, pie for shares, bar otherwise, table when tiny', () => {
  expect(defaultView(tableOf(MONTHS), 0)).toBe('line')
  expect(defaultView(tableOf(SHARES), 0)).toBe('pie')
  expect(defaultView(tableOf(BAR), 0)).toBe('bar')
  expect(defaultView(tableOf('| A | B |\n|---|---|\n| x | 1 |\n| y | 2 |\n'), 0)).toBe('table')
})

test('pie is offered only for non-negative values; units and thousands separators parse', () => {
  expect(availableViews(tableOf(SHARES), 0)).toContain('pie')
  expect(availableViews(tableOf('| A | B |\n|---|---|\n| x | -1 |\n| y | 5 |\n| z | 2 |\n'), 0)).not.toContain('pie')
  const t = tableOf(MONTHS)
  expect(t.cols[0]?.values).toEqual([1200, 1450, 1900])
  expect(tableOf('| A | Size |\n|---|---|\n| a | 3 kB |\n| b | 5 kB |\n').cols[0]?.unit).toBe('kB')
})

test('a second numeric column can be charted and every view yields a valid svg', () => {
  const t = tableOf('| Plan | Price | Users |\n|---|---|---|\n| A | 5 | 100 |\n| B | 9 | 80 |\n| C | 20 | 20 |\n')
  expect(t.cols.map((c) => c.name)).toEqual(['Price', 'Users'])
  for (const v of ['bar', 'pie', 'line'] as const) {
    const svg = chartSvg(tableCard(t, 1, v), 420)
    expect(svg.startsWith('<svg')).toBe(true)
  }
})

test('splitAll finds fences and tables together and groups tables on their own', () => {
  const pieces = splitAll(`${BAR}\nthen\n:::strip pass=2\n:::\n`)
  expect(hasCard(pieces)).toBe(true)
  expect(groupPieces(pieces).map((g) => g.type)).toEqual(['table', 'text', 'cards'])
})

test('animation is opt-in and adds only classes and one style block', () => {
  const t = tableOf('| Plan | Price |\n|---|---|\n| A | 5 |\n| B | 9 |\n| C | 20 |\n')
  const card = tableCard(t, 0, 'bar')
  const still = chartSvg(card, 520)
  const moving = chartSvg(card, 520, true)
  expect(still.includes('<style>')).toBe(false)
  expect(moving.includes('<style>') && moving.includes('class="grow"')).toBe(true)
  expect(moving.split('<rect').length).toBe(still.split('<rect').length)
})
