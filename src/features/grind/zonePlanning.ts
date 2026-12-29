import { summarize, type Sample } from './insights.ts'

type AgrisInputs = {
  points: number
  cost: number | null
  kills: number
  stack: number
  amount: number
  bonus: number
  price: number
}
const integer = (n: number, limit: number) => Number.isSafeInteger(n) && n >= 0 && n <= limit

/** A single enemy type and one fixed vendor stack per kill. Rounding each
 * drop individually prevents fractional loot from accumulating across kills.
 * Null cost denotes an explicit exclusion. Zero means no cost is known. */
export function agrisEstimate({ points, cost, kills, stack, amount, bonus, price }: AgrisInputs) {
  if (
    !integer(points, 10_000_000) ||
    (cost !== null && !integer(cost, 1_000_000)) ||
    !integer(kills, 1e7) ||
    !integer(stack, 1e6) ||
    !integer(price, 1e13) ||
    ![0, 50, 100].includes(amount) ||
    ![0, 200, 300].includes(bonus)
  )
    return null
  const active = bonus > 0 && cost !== null
  const budget = !active ? 0 : cost ? Math.floor(points / cost) : null
  const covered = budget === null ? null : Math.min(kills, budget)
  const spent = covered === null ? null : covered * (cost ?? 0)
  const base = Math.floor((stack * (100 + amount)) / 100)
  const boosted = active ? Math.floor((stack * (100 + amount + bonus)) / 100) : base
  const extra = covered === null || !stack || !kills ? null : covered * (boosted - base)
  const units = extra === null ? null : base * kills + extra
  const silver = (n: number | null) => (n !== null && price && Number.isSafeInteger(n * price) ? n * price : null)
  return {
    budget,
    covered,
    spent,
    left: spent === null ? null : points - spent,
    base,
    boosted,
    units,
    extra,
    total: silver(units),
    gain: silver(extra),
  }
}

export const spotTiers = [
  { value: 'all', label: 'Average', fraction: 1 },
  { value: 'high', label: 'Top 25%', fraction: 4 },
  { value: 'top', label: 'Top 10%', fraction: 10 },
] as const

/** Rank local observations independently per spot. A run counts as one
 * observation, then the displayed rates weight the selected runs by time.
 * Every cutoff tie is included. */
export function zoneStats(samples: Sample[], tier: string, since = 0) {
  const size = spotTiers.find((t) => t.value === tier)?.fraction ?? 1
  const groups = new Map<string, Sample[]>()
  for (const s of samples) {
    if (s.mode !== 'pve' || s.at < since || s.seconds <= 0) continue
    const list = groups.get(s.spot) ?? []
    list.push(s)
    groups.set(s.spot, list)
  }
  const stats = new Map<string, ReturnType<typeof summarize> & { available: number }>()
  for (const [name, runs] of groups) {
    if (runs.length < size) continue
    let selected = runs
    if (size > 1) {
      // Cross-products can exceed the safe range for high-value runs.
      const compare = (a: Sample, b: Sample) =>
        Number(BigInt(b.net) * BigInt(a.seconds) - BigInt(a.net) * BigInt(b.seconds))
      runs.sort(compare)
      const boundary = runs[Math.ceil(runs.length / size) - 1]
      selected = runs.filter((s) => compare(s, boundary) <= 0)
    }
    stats.set(name, { ...summarize(selected), available: runs.length })
  }
  return stats
}
