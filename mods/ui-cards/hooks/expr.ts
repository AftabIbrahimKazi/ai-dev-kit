export type Vars = Record<string, number>
export type Compiled = (vars: Vars) => number

type Node = (vars: Vars) => number

const MAX_LENGTH = 240
const MAX_DEPTH = 40
const TOKEN = /\s*(\d+\.?\d*(?:e[+-]?\d+)?|\.\d+|[a-z_]\w*|[-+*/^(),])/iy
const CONSTANTS: Vars = { pi: Math.PI, e: Math.E }
const FUNCTIONS: Record<string, (...args: number[]) => number> = {
  sqrt: Math.sqrt,
  abs: Math.abs,
  ln: Math.log,
  log10: Math.log10,
  exp: Math.exp,
  floor: Math.floor,
  round: Math.round,
  min: Math.min,
  max: Math.max,
  pow: Math.pow,
  sin: Math.sin,
  cos: Math.cos,
}

function tokenize(src: string): string[] {
  const out: string[] = []
  let at = 0
  TOKEN.lastIndex = 0
  while (at < src.length) {
    if (/^\s*$/.test(src.slice(at))) break
    TOKEN.lastIndex = at
    const m = TOKEN.exec(src)
    if (!m || m[1] === undefined) throw new Error('bad token')
    out.push(m[1])
    at = TOKEN.lastIndex
  }
  return out
}

function lookup(name: string, vars: Vars): number {
  if (Object.hasOwn(vars, name)) return vars[name] ?? NaN
  if (Object.hasOwn(CONSTANTS, name)) return CONSTANTS[name] ?? NaN
  return NaN
}

export function compile(src: string): Compiled | null {
  if (src.length > MAX_LENGTH) return null
  try {
    const tokens = tokenize(src)
    let pos = 0
    let depth = 0

    const peek = (): string | undefined => tokens[pos]
    const take = (): string => {
      const t = tokens[pos++]
      if (t === undefined) throw new Error('unexpected end')
      return t
    }
    const expect = (t: string): void => {
      if (take() !== t) throw new Error(`expected ${t}`)
    }

    const atom = (): Node => {
      const t = take()
      if (/^(\d|\.)/.test(t)) {
        const n = Number(t)
        return () => n
      }
      if (t === '(') {
        const inner = expr()
        expect(')')
        return inner
      }
      if (/^[a-z_]/i.test(t)) {
        if (peek() === '(') {
          take()
          const fn = Object.hasOwn(FUNCTIONS, t) ? FUNCTIONS[t] : undefined
          if (!fn) throw new Error('unknown function')
          const args: Node[] = []
          if (peek() !== ')') {
            args.push(expr())
            while (peek() === ',') {
              take()
              args.push(expr())
            }
          }
          expect(')')
          return (v) => fn(...args.map((a) => a(v)))
        }
        return (v) => lookup(t, v)
      }
      throw new Error('unexpected token')
    }

    const power = (): Node => {
      const base = atom()
      if (peek() === '^') {
        take()
        const exp = unary()
        return (v) => Math.pow(base(v), exp(v))
      }
      return base
    }

    const unary = (): Node => {
      if (++depth > MAX_DEPTH) throw new Error('too deep')
      const t = peek()
      let node: Node
      if (t === '-') {
        take()
        const inner = unary()
        node = (v) => -inner(v)
      } else if (t === '+') {
        take()
        node = unary()
      } else {
        node = power()
      }
      depth--
      return node
    }

    const term = (): Node => {
      let left = unary()
      while (peek() === '*' || peek() === '/') {
        const op = take()
        const right = unary()
        const l = left
        left = op === '*' ? (v) => l(v) * right(v) : (v) => l(v) / right(v)
      }
      return left
    }

    function expr(): Node {
      let left = term()
      while (peek() === '+' || peek() === '-') {
        const op = take()
        const right = term()
        const l = left
        left = op === '+' ? (v) => l(v) + right(v) : (v) => l(v) - right(v)
      }
      return left
    }

    const root = expr()
    if (pos < tokens.length) throw new Error('trailing input')
    return (vars) => root(vars)
  } catch {
    return null
  }
}
