import { ruleKey, type Choice } from './catalog.ts'
import { priceLevel, forecast, rangePrice, type Level, type Context, type Edits } from './cost.ts'

export function weeklyEstimate(rows: Level[], supply: number) {
  const time = rows.reduce((sum, r) => sum + r.level.time, 0)
  return { time, weeks: supply > 0 ? Math.ceil(time / supply) : undefined }
}
type Option = { fs: number; time: number; cost: number }
// Use ordinary five-stack recommendations through the +300 exchange band
// and six-stack Blackstar jumps after it. Don't replace method, Valks,
// clicks or pity choices. A fixed click budget can't be reduced by more FS.
export function weeklyPlan(c: Choice, ctx: Context, from: number, to: number, supply: number, weeks: number) {
  const original = forecast(c, ctx)
  const rows = original.slice(from, Math.max(to, from))
  const before = weeklyEstimate(rows, supply)
  const proposals = rows.map((row, i) => {
    const edit = ctx.edits[ruleKey(c, row.rule)]
    const results: Option[] = [{ fs: row.fs, time: row.level.time, cost: row.level.total }]
    if (row.pityPricing || row.custom || row.rule.fixed || !row.rule.time || row.fs >= 520) return results
    const gate = 300 + row.extra
    const candidates = new Set<number>()
    for (let n = row.extra; n < gate; n += 5) candidates.add(n)
    for (let n = gate; n < 520; n += 6) candidates.add(n)
    candidates.add(520)
    for (const fs of candidates) {
      if (fs <= row.fs) continue
      const { level } = priceLevel(c, row.rule, ctx, original[from + i - 1], { ...edit, fs })
      if (level.missing.length) continue
      const prev = results.at(-1)!
      if (level.time < prev.time - 1e-10) results.push({ fs, time: level.time, cost: level.total })
    }
    return results
  })
  const minimum = proposals.reduce((sum, list) => sum + list.at(-1)!.time, 0)
  const fastest = supply > 0 ? Math.ceil(minimum / supply) : undefined
  const limit = weeks > 0 && supply > 0 ? Math.max(minimum, weeks * supply) : before.time
  const picks = proposals.map(() => 0)
  let time = before.time
  // At the last step value only the remaining shortfall. This permits a
  // small upgrade on another grade to beat a large jump past the deadline.
  while (time > limit + 1e-8) {
    let best = Infinity,
      at = -1,
      next = 0,
      gain = 0
    let finish = Infinity,
      last = -1,
      final = 0,
      remaining = 0
    for (const [i, options] of proposals.entries()) {
      const current = options[picks[i]]
      for (let j = picks[i] + 1; j < options.length; j++) {
        const option = options[j],
          saved = current.time - option.time
        const delta = option.cost - current.cost
        const score = delta / saved
        if (saved >= time - limit - 1e-8 && delta < finish) {
          finish = delta
          last = i
          final = j
          remaining = saved
        }
        if (score < best) {
          best = score
          at = i
          next = j
          gain = saved
        }
      }
    }
    if (at < 0) break
    if (gain >= time - limit - 1e-8 && last >= 0) {
      at = last
      next = final
      gain = remaining
    }
    picks[at] = next
    time -= gain
  }
  const edits: Edits = { ...ctx.edits }
  for (const [i, row] of rows.entries()) {
    if (!picks[i]) continue
    const key = ruleKey(c, row.rule)
    edits[key] = { ...edits[key], fs: proposals[i][picks[i]].fs }
  }
  const updated = forecast(c, { ...ctx, edits })
  const after = weeklyEstimate(updated.slice(from, Math.max(to, from)), supply)
  return { before, after, fastest, minimum, edits, levels: updated, budget: rangePrice(updated, from, to, ctx.book) }
}
