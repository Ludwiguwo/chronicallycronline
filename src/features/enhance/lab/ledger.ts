import { forecast, probability, units, value, type Context, type Level, type Estimate } from './cost.ts'
import { growthPrice, stoneForecast, polishKey, type Growth, type GrowthSettings } from './alchemy.ts'
import { polishing } from './polishing.ts'
import { itemById, startIndex, type Item } from './items.ts'
import { clicks, newResult, type Log, type Result } from './journal.ts'
import { combine, type Trial } from './luck.ts'
import { keysFor, stackKeys, stoneKeys, equipmentChoice } from './resources.ts'

export function journalKeys(items: Item[]) {
  const keys = new Set<string>()
  for (const item of items) {
    if (item.choice) keysFor(equipmentChoice(item.choice, item)).forEach((k) => keys.add(k))
    if (item.stone) {
      stoneKeys.forEach((k) => keys.add(k))
      polishing[item.stone].forEach(([id]) => keys.add(polishKey(id)))
    }
  }
  return keys.size ? [...keys] : stackKeys
}
export const isGrowth = (row: Level | Growth): row is Growth => 'essence' in row
export function gradeOf(row: Level | Growth) {
  return isGrowth(row) ? row.name : row.rule.target
}
export function ledgerRow(item: Item, plan: Level | Growth, result: Result, ctx: Context) {
  const { book } = ctx
  const { failures, successes, pities, fs } = result
  const attempts = clicks(result),
    done = successes > 0
  const fixed = isGrowth(plan) || plan.rule.fixed
  const pity = result.limit ?? (isGrowth(plan) ? plan.pity : plan.rule.pity)
  const recorded = fixed || fs != null
  const stack = fixed ? 0 : (fs ?? plan.fs)
  const odds = isGrowth(plan) ? plan : probability(plan.rule, stack, plan.method, pity)
  const limit = isGrowth(plan) ? plan.pity : plan.rule.pity
  const estimate = isGrowth(plan) ? plan.cost : plan.direct
  let spent: Estimate, average: Estimate, stackCost: number | undefined
  if (isGrowth(plan)) {
    spent = growthPrice(plan.entry, plan.i, book, attempts, pities, Math.max(1, successes)).cost
    average = growthPrice(plan.entry, plan.i, book, odds.mean, 0).cost
  } else {
    const c = equipmentChoice(item.choice!, item),
      s = plan.rule,
      method = plan.method
    function cost(n: number, failed: number, protectedClicks: number) {
      const basket = units(s, method, n, failed, protectedClicks, c.base)
      if (s.failure === 'manos' && !s.index) basket[c.base] = protectedClicks
      return value(basket, book)
    }
    spent = cost(attempts, failures, attempts - pities)
    average = cost(odds.mean, odds.mean - 1, odds.mean - odds.pities)
    if (!fixed && recorded) {
      const extra = Math.min(stack, plan.extra),
        cry = Math.max(0, extra - ctx.options.permanent)
      const single = ctx.stack(stack - extra) + cry * (book.valksCry ?? 0)
      if (successes === pities && done) stackCost = 0
      else if (Number.isFinite(single) && (!cry || book.valksCry != null))
        stackCost = single * Math.max(1, successes - pities)
    }
  }
  if (!attempts) spent = value({}, book)
  const expected = average.total * Math.max(1, successes)
  const missing = [...new Set([...spent.missing, ...average.missing])]
  const trial = recorded && done ? { odds, attempts, times: successes } : undefined
  const luck = trial ? combine([trial]) : undefined
  const best = recorded && !done ? combine([{ odds, attempts: attempts + 1, times: 1 }]) : undefined
  return {
    item,
    plan,
    grade: gradeOf(plan),
    result,
    attempts,
    done,
    recorded,
    fixed,
    pity,
    limit,
    stack,
    odds,
    spent,
    expected,
    estimate,
    missing,
    stackCost,
    trial,
    luck,
    best,
    saved: expected - spent.total,
  }
}
export type LedgerRow = ReturnType<typeof ledgerRow>
export function summarize(rows: LedgerRow[]) {
  let attempts = 0,
    levels = 0,
    pities = 0,
    spent = 0,
    expected = 0,
    resolved = 0,
    compared = 0,
    eligible = 0,
    recorded = 0
  const missing = new Set<string>(),
    trials: Trial[] = []
  for (const row of rows) {
    if (row.attempts) levels++
    attempts += row.attempts
    if (!row.done) continue
    resolved++
    recorded += row.attempts
    pities += row.result.pities
    row.missing.forEach((k) => missing.add(k))
    if (!row.missing.length) {
      spent += row.spent.total
      expected += row.expected
      compared++
    }
    if (row.trial) {
      trials.push(row.trial)
      eligible += row.result.successes
    }
  }
  const saved = expected - spent
  return {
    attempts,
    levels,
    pities,
    spent,
    expected,
    saved,
    resolved,
    recorded,
    eligible,
    compared,
    missing: [...missing],
    luck: combine(trials),
  }
}
export type Summary = ReturnType<typeof summarize>
export function ledger(log: Log, ctx: Context, settings: GrowthSettings = {}) {
  const item = itemById(log.item)!
  const start = startIndex(item, log.start)
  const plans = item.choice
    ? forecast(equipmentChoice(item.choice, item), ctx)
    : stoneForecast(item.stone!, ctx.book, settings)
  const rows = plans.slice(start).map((plan) => ledgerRow(item, plan, log.levels[gradeOf(plan)] ?? newResult, ctx))
  return { id: log.id, log, item, rows, totals: summarize(rows) }
}
export type Ledger = ReturnType<typeof ledger>
