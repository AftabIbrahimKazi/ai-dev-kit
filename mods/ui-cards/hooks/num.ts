const THOUSAND = 1000
const MILLION = 1000000
const BILLION = 1000000000
const CENTS = 100

function group(int: string): string {
  return int.replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

function trim(n: number): string {
  return String(Number(n.toFixed(1)))
}

export function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '-'
  const r = Math.round(Math.abs(n) * CENTS) / CENTS
  const [int = '0', frac] = String(r).split('.')
  return `${n < 0 && r !== 0 ? '-' : ''}${group(int)}${frac ? `.${frac}` : ''}`
}

export function fmtCompact(n: number): string {
  if (!Number.isFinite(n)) return '-'
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= BILLION) return `${sign}${trim(a / BILLION)}B`
  if (a >= MILLION) return `${sign}${trim(a / MILLION)}M`
  if (a >= THOUSAND * 10) return `${sign}${trim(a / THOUSAND)}k`
  return fmtNum(n)
}
