import type { Distribution } from './cost.ts'

export type Trial = { odds: Distribution; attempts: number; times: number }
export type Luck = {
  attempts: number
  mean: number
  low: number
  high: number
  top: number
  bottom: number
  mass: number
  typical: number
  tail: number
  favorable: boolean
  approximate: boolean
  bins: { x: number; p: number; end: number }[]
}
// The input is a survival curve with a final guaranteed attempt. Keeping that
// last mass makes ties count in both tails, including a one-click certainty.
function probabilities(odds: Distribution) {
  return odds.survive.map((x, i, a) => Math.max(0, x - (a[i + 1] ?? 0)))
}
function product(a: number[], b: number[]) {
  const out = Array(a.length + b.length - 1).fill(0) as number[]
  for (let i = 0; i < a.length; i++) if (a[i]) for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j]
  return out
}
// Normal CDF, maximum error below 8e-8. Only used for very large collections.
function cdf(x: number) {
  const z = Math.abs(x),
    t = 1 / (1 + 0.2316419 * z)
  const tail =
    (Math.exp(-0.5 * z * z) / Math.sqrt(2 * Math.PI)) *
    t *
    (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))))
  return x < 0 ? tail : 1 - tail
}
export function combine(trials: Trial[]): Luck | undefined {
  if (!trials.length) return
  let mean = 0,
    attempts = 0,
    n = 0,
    max = 0,
    variance = 0,
    work = 0
  const parts = trials.map(({ odds, times, attempts: count }) => {
    const p = probabilities(odds)
    variance += times * p.reduce((v, x, i) => v + x * (i + 1 - odds.mean) ** 2, 0)
    mean += odds.mean * times
    attempts += count
    work += p.length * times * (max - n + 1 + ((times - 1) * (p.length - 1)) / 2)
    n += times
    max += times * p.length
    return { p, times }
  })
  const approximate = work > 12_000_000 && variance > 0
  let values = [1]
  if (!approximate)
    for (const { p, times } of parts) if (p.length > 1) for (let j = 0; j < times; j++) values = product(values, p)
  const sigma = Math.sqrt(variance)
  function mass(lo: number, hi: number) {
    const from = Math.max(lo, n),
      to = Math.min(hi, max)
    if (from > to) return 0
    if (approximate)
      return Math.max(
        0,
        (to === max ? 1 : cdf((to + 0.5 - mean) / sigma)) - (from === n ? 0 : cdf((from - 0.5 - mean) / sigma)),
      )
    let sum = 0
    for (let i = from - n; i <= to - n; i++) sum += values[i] ?? 0
    return Math.min(1, sum)
  }
  function quantile(p: number) {
    let lo = n,
      hi = max
    while (lo < hi) {
      const mid = Math.floor((lo + hi) / 2)
      if (mass(n, mid) >= p) hi = mid
      else lo = mid + 1
    }
    return lo
  }
  const low = quantile(0.16),
    high = quantile(0.84),
    top = mass(n, attempts),
    bottom = mass(attempts, max)
  const bins: Luck['bins'] = []
  const width = Math.max(1, Math.ceil((max - n + 1) / 96))
  for (let x = n; x <= max; x += width) {
    const end = Math.min(max, x + width - 1)
    bins.push({ x, p: mass(x, end), end })
  }
  return {
    attempts,
    mean,
    low,
    high,
    top,
    bottom,
    mass: mass(attempts, attempts),
    typical: mass(low, high),
    tail: Math.min(top, bottom),
    favorable: top <= bottom,
    approximate,
    bins,
  }
}
export function luckLabel(luck?: Luck) {
  if (!luck) return '—'
  return (
    (luck.approximate ? '≈ ' : '') +
    (luck.favorable ? 'Top ' : 'Bottom ') +
    (luck.tail < 0.005 ? '<1' : Math.round(100 * luck.tail)) +
    '%'
  )
}
