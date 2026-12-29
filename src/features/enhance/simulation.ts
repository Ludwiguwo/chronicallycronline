import type { Step } from './gear'

export const MAX_ATTEMPTS = 1001
export const MAX_STACK = 9999
export const HISTORY_LIMIT = 500

export type Settings = {
  gear: string
  rank: number
  stack: number
  cron: boolean
  artisan: boolean
  limit: number
  failGain?: number
  durability?: number
  cronCount?: number
}

export type Preset = { id: string; settings: Settings; name: string }

export const bounded = (value: number, max: number, min = 0) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min

/** The first stack to reach the profile threshold retains its full increment. Further increments
 * contribute a fifth of the usual gain, with a final non-Anvil ceiling of 90%. */
export function softcap(base: number, threshold = 70) {
  if (!(base > 0)) return Infinity
  return Math.max(0, Math.ceil(10 * (threshold / base - 1) - 1e-10))
}
export function chanceAt(step: Pick<Step, 'base' | 'fixed' | 'softcapRate'>, stack: number) {
  if (step.fixed) return step.base
  const stacks = bounded(stack, MAX_STACK),
    full = Math.min(softcap(step.base, step.softcapRate), stacks)
  const percent = step.base * (1 + full / 10 + (stacks - full) / 50)
  return Math.min(90, Math.round(percent * 1e8) / 1e8)
}

export type Trial = {
  step: Step
  stack: number
  pity: number
  protected: boolean
  failGain: number
  artisan: boolean
  cronPrice: number
  materialPrice?: number
  materialPartial?: boolean
  fragmentPrice?: number
  copyPrice?: number
}

export type Attempt = {
  stack: number
  pity: number
  chance: number
  guaranteed: boolean
  cron: number
  success: boolean
  drop: boolean
  stackAfter: number
  pityAfter: number
  durability: number
  fragments: number
  copies: number
  cost: number
  partial: boolean
}

export type TrialResult = { stack: number; pity: number; events: Attempt[] }

export function repairQuote(trial: Trial) {
  const { step } = trial
  const unitRecovery = (step.repairWithCopy ? 10 : 1) * (trial.artisan ? 5 : 1)
  const quantity = Math.ceil(step.durability / unitRecovery)
  const unitPrice = step.repairWithCopy ? trial.copyPrice : trial.fragmentPrice
  return {
    copies: step.repairWithCopy ? quantity : 0,
    fragments: step.repairWithCopy ? 0 : quantity,
    cost: quantity * (unitPrice ?? 0),
    partial: quantity > 0 && unitPrice == null,
  }
}

function atAttempt(trial: Trial, stack: number, pity: number) {
  const { step } = trial
  const guaranteed = step.pity > 0 && pity >= step.pity
  const cron = trial.protected && !guaranteed ? step.cron : 0
  const chance = guaranteed ? 100 : chanceAt(step, stack)
  const drop = !guaranteed && !cron && step.drop
  const stackAfter = bounded(stack + (step.fixed ? 0 : trial.failGain), MAX_STACK)
  const baseCost = (trial.materialPrice ?? 0) * step.count + trial.cronPrice * cron
  return { guaranteed, cron, chance, drop, stackAfter, baseCost }
}

/** Roll a batch against one starting item. Once it changes tier the batch ends. */
export function simulate(trial: Trial, attempts: number, random: () => number = Math.random): TrialResult {
  const { step } = trial
  const events: Attempt[] = []
  const repair = repairQuote(trial)
  let stack = bounded(trial.stack, MAX_STACK),
    pity = bounded(trial.pity, step.pity)
  const count = bounded(attempts, MAX_ATTEMPTS)
  for (let i = 0; i < count; i++) {
    const a = atAttempt(trial, stack, pity)
    const success = a.chance === 100 || random() < a.chance / 100
    const drop = !success && a.drop
    // Naturally safe PRI–TRI Tuvala steps consume durability on success.
    const needsRepair = !success || step.base === 100
    const event: Attempt = {
      stack,
      pity,
      chance: a.chance,
      guaranteed: a.guaranteed,
      cron: a.cron,
      success,
      drop,
      stackAfter: success ? (a.guaranteed || step.fixed ? stack : 0) : a.stackAfter,
      pityAfter: success ? 0 : pity + 1,
      durability: needsRepair ? step.durability : 0,
      fragments: needsRepair ? repair.fragments : 0,
      copies: needsRepair ? repair.copies : 0,
      cost: a.baseCost + (needsRepair ? repair.cost : 0),
      partial: !!trial.materialPartial || trial.materialPrice == null || (needsRepair && repair.partial),
    }
    events.push(event)
    stack = event.stackAfter
    pity = event.pityAfter
    if (success || drop) break
  }
  return { events, stack, pity }
}

/** Exact survival recurrence, not a Monte Carlo estimate. Expected totals stop
 * at the first successful upgrade, downgrade, or requested attempt limit. */
export function forecast(trial: Trial, attempts = MAX_ATTEMPTS) {
  const { step } = trial
  const repair = repairQuote(trial)
  let stack = bounded(trial.stack, MAX_STACK),
    pity = bounded(trial.pity, step.pity)
  const cap = bounded(attempts, MAX_ATTEMPTS)
  let reach = 1,
    success = 0,
    downgrade = 0,
    expected = 0,
    expectedCron = 0,
    expectedCost = 0,
    expectedFragments = 0,
    expectedCopies = 0,
    anvil = 0,
    spent = 0,
    maxCron = 0,
    partial = false
  const rows: {
    attempt: number
    chance: number
    cumulative: number
    reach: number
    cost: number
    cron: number
    stack: number
  }[] = []
  for (let i = 1; i <= cap; i++) {
    const a = atAttempt(trial, stack, pity)
    const win = (reach * a.chance) / 100
    const fail = reach - win
    if (a.guaranteed) anvil = reach
    success += win
    expected += reach
    expectedCron += reach * a.cron
    const repairWeight = step.base === 100 ? reach : fail
    expectedCost += reach * a.baseCost + repairWeight * repair.cost
    expectedFragments += repairWeight * repair.fragments
    expectedCopies += repairWeight * repair.copies
    if (trial.materialPartial || trial.materialPrice == null || (!a.guaranteed && repair.partial)) partial = true
    maxCron += a.cron
    spent += a.baseCost + (!a.guaranteed ? repair.cost : 0)
    rows.push({
      attempt: i,
      chance: a.chance,
      cumulative: a.guaranteed ? 100 : Math.min(100, success * 100),
      reach: reach * 100,
      cost: spent,
      cron: maxCron,
      stack,
    })
    if (a.chance === 100) {
      success = 1
      reach = 0
      break
    }
    if (a.drop) {
      downgrade = fail
      reach = 0
      break
    }
    reach = fail
    stack = a.stackAfter
    pity++
  }
  return {
    rows,
    expected,
    expectedCron,
    expectedCost,
    expectedFragments,
    expectedCopies,
    partial,
    maxCron,
    maxCost: spent,
    anvil: anvil * 100,
    success: Math.min(100, success * 100),
    downgrade: downgrade * 100,
    remaining: Math.max(0, reach * 100),
  }
}

/** Match the first roll reaching a probability goal. A rounded cumulative
 * 100% is not sufficient for a guarantee, even for a very long series. */
export function attemptForChance(projection: ReturnType<typeof forecast>, percent: number) {
  if (!Number.isFinite(percent) || percent <= 0 || percent > 100) return
  return projection.rows.find((row) => (percent === 100 ? row.chance === 100 : row.cumulative + 1e-10 >= percent))
}

export type RecordEntry = Attempt & {
  id: number
  gear: string
  rank: number
  region: string
  material: string
  count: number
  /** Older history rows predate batch grouping and replay. */
  at?: number
  batchId?: number
  setup?: Settings
}

export type Totals = {
  attempts: number
  successes: number
  guaranteed: number
  downgrades: number
  durability: number
  fragments: number
  copies: number
  crons: number
  cost: number
  partial: boolean
}
export const emptyTotals: Totals = {
  attempts: 0,
  successes: 0,
  guaranteed: 0,
  downgrades: 0,
  durability: 0,
  fragments: 0,
  copies: 0,
  crons: 0,
  cost: 0,
  partial: false,
}

export type Session = {
  settings: Settings
  pity: Record<string, number>
  entries: RecordEntry[]
  totals: Totals
}

export const initialSession: Session = {
  settings: { gear: 'blackstar-0', rank: 5, stack: 200, cron: true, artisan: false, limit: 5 },
  pity: {},
  entries: [],
  totals: emptyTotals,
}

export function accumulate(previous: Totals, events: Attempt[]) {
  const result = { ...previous }
  for (const event of events) {
    result.attempts++
    result.successes += Number(event.success)
    result.guaranteed += Number(event.guaranteed)
    result.downgrades += Number(event.drop)
    result.durability += event.durability
    result.fragments += event.fragments
    result.copies = (result.copies ?? 0) + event.copies
    result.crons += event.cron
    result.cost += event.cost
    result.partial ||= event.partial
  }
  return result
}
