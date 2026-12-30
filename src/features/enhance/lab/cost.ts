import { choiceOf, originCrystal, methods, ruleKey, type Rule, type Choice, type Method } from './catalog.ts'
import { stackQuoter, type StackControls, type SilverBook, type BlackstarQuote } from './stackCost.ts'

export type Edit = { fs?: number; valks?: boolean; method?: Method; clicks?: number; pity?: boolean }
export type Assumptions = {
  valks: number
  permanent: number
  free: boolean
  costume: boolean
  yield: number
  outfit: number
}
export const defaults: Assumptions = {
  valks: 10,
  permanent: 0,
  free: false,
  costume: false,
  yield: 993,
  outfit: 2200000000,
}
export type Edits = Record<string, Edit>
export type Distribution = { chance: number; mean: number; pities: number; over: number; survive: number[] }
export type Basket = Record<string, number>
export type Estimate = {
  items: Basket
  stacks: number
  recoveryStacks?: number
  total: number
  missing: string[]
  time: number
}
type PricedStep = { rule: Rule; method: Method; level: Estimate }
export type Level = Distribution & {
  rule: Rule
  fs: number
  baseFS: number
  extra: number
  cry: number
  method: Method
  gain: number
  planned: number
  protectedClicks: number
  stackValue: number
  stackPaid: number
  level: Estimate
  total: Estimate
  direct: Estimate
  recovery: Estimate
  attempt: Estimate
  materialCost: number
  pityPricing: boolean
  custom: boolean
  recoveryRate: number
  accessorySteps?: PricedStep[]
}
export type QuoteStack = (n: number) => number
export type Context = { book: SilverBook; options: Assumptions; edits: Edits; stack: QuoteStack }

export function success(s: Rule, stack: number) {
  const base = s.rate / 100
  if (s.fixed) return base
  if (s.family === 'tuvala' && s.index === 0) return Math.min(0.9, 0.7 + 0.017997 * stack)
  const soft = Math.max(0, Math.ceil(10 * (s.cap / s.rate - 1) - 1e-8))
  const normal = Math.min(stack, soft)
  return Math.min(0.9, base + base * (0.1 * normal + s.slow * (stack - normal)))
}
// Match the table's fifth-decimal ties. Its display accumulates the bonus
// one stack at a time before adding the base. Keep the unrounded probability
// above for distributions, which evaluate many thousands of stack values.
export function chancePercent(s: Rule, stack: number) {
  if (s.fixed) return s.rate
  if (s.family === 'tuvala' && s.index === 0) return success(s, stack) * 100
  const base = s.rate / 100
  let bonus = 0
  for (let n = 0; n < stack && base + bonus < 0.9; n++)
    bonus += base * (base + bonus < s.cap / 100 - 1e-12 ? 0.1 : s.slow)
  return Math.min(90, Math.round((base + bonus) * 1e6) / 1e4)
}
export function overPercent(over: number) {
  return (100 * over).toFixed(2)
}
export function failGain(s: Rule, method: Method) {
  return s.fixed || method === 'origin' ? 0 : method === 'cron' ? 1 : s.gain
}
// P(X >= k+1), indexed from the first paid click. The guaranteed click is
// included in the expectation, but doesn't consume protection or a stack.
export function distribution(chance: (i: number) => number, pity: number): Distribution {
  const survive = [1]
  let mean = 1,
    remaining = 1
  for (let i = 0; i < pity; i++) {
    remaining *= 1 - chance(i)
    survive.push(remaining)
    mean += remaining
  }
  return {
    chance: chance(0),
    mean,
    pities: pity ? remaining : 0,
    over: pity ? survive[Math.min(pity, Math.ceil(mean))] : 0,
    survive,
  }
}
export function probability(s: Rule, fs: number, method: Method, pity = s.pity) {
  const gain = fs === 0 && s.failure === 'break' ? 0 : failGain(s, method)
  return distribution((i) => success(s, fs + i * gain), pity)
}
export function addItems(items: Basket, other: Basket, scale = 1) {
  for (const [id, n] of Object.entries(other)) if (n && scale) items[id] = (items[id] ?? 0) + n * scale
  return items
}
export function value(items: Basket, book: SilverBook, stacks = 0, time = 0): Estimate {
  const missing: string[] = []
  let total = Number.isFinite(stacks) ? stacks : 0
  if (!Number.isFinite(stacks)) missing.push('stacks')
  for (const [key, n] of Object.entries(items)) {
    if (!n) continue
    if (book[key] == null) missing.push(key)
    else total += n * book[key]!
  }
  return { items, stacks, total, missing, time }
}
export function sumEstimates(parts: Estimate[], book: SilverBook) {
  const items: Basket = {}
  let stacks = 0,
    recoveryStacks = 0,
    time = 0
  for (const p of parts) {
    addItems(items, p.items)
    stacks += p.stacks
    recoveryStacks += p.recoveryStacks ?? 0
    time += p.time
  }
  return { ...value(items, book, stacks, time), recoveryStacks }
}
export function rangePrice(rows: PricedStep[], from: number, to: number, book: SilverBook, copies = 1) {
  const selected = rows.slice(from, Math.max(from, to))
  // A run of destructive raw levels only pays its last stack. Cron protection
  // ends the run. Do the same for any subrange and for the cumulative column.
  const one = sumEstimates(
    selected.map((r, i) =>
      r.rule.failure === 'break' && r.method === 'raw' && selected[i + 1]?.method === 'raw'
        ? { ...r.level, stacks: 0, recoveryStacks: 0 }
        : r.level,
    ),
    book,
  )
  // Share the final destructive stack within an item, never across items.
  if (copies === 1) return one
  return {
    ...value(addItems({}, one.items, copies), book, one.stacks * copies, one.time * copies),
    recoveryStacks: (one.recoveryStacks ?? 0) * copies,
  }
}
export function units(
  s: Rule,
  method: Method,
  attempts: number,
  failures: number,
  protectedClicks: number,
  base: string,
) {
  const items: Basket = {}
  if (s.material) items[s.material] = s.quantity * attempts
  if (s.failure === 'break' && s.index === 0) items[base] += attempts
  if (s.failure === 'manos' && s.index === 0) items[base] = attempts + failures
  if (s.repairs && failures) items.memory = failures * s.repairs
  if (method === 'cron' && protectedClicks) items.cron = Math.ceil(s.crons * protectedClicks)
  if (method === 'origin' && protectedClicks) items[originCrystal(s)] = attempts
  return items
}
// A permanent bonus can move the recommended starting exchange down a
// bracket, including for the DUO → TET replacement in a Blackstar route.
export function recommendedBase(rule: Rule, o: Assumptions) {
  if (rule.family === 'blackstar') {
    if (o.permanent >= 4 && rule.index === 1) return 20
    if (o.permanent >= 4 && rule.index === 11) return 60
    if (o.permanent && rule.index === 2) return 30
    if (o.permanent && rule.index === 9) return 35
  }
  if (rule.family === 'sovereign' && o.valks === 13 && o.permanent === 5)
    return [40, 45, 45, 155, 210, 255, 300, 300, 318, 372][rule.index]
  return rule.stacks - (rule.valks ? 10 : 0)
}
export function stepSettings(rule: Rule, edit: Edit, o: Assumptions) {
  const method = edit.method && methods(rule).includes(edit.method) ? edit.method : rule.method
  const use =
    rule.family === 'sovereign' && rule.index === 1 && o.valks === 13 && o.permanent === 5 ? false : rule.valks
  const cry = !rule.fixed && (edit.valks ?? use) ? o.valks : 0
  const extra = rule.fixed ? 0 : o.permanent + cry
  const fs = rule.fixed ? 0 : Math.max(extra, Math.min(520 + extra, edit.fs ?? recommendedBase(rule, o) + extra))
  return { method, fs, cry, extra, baseFS: fs - extra }
}
export function priceLevel(c: Choice, rule: Rule, ctx: Context, previous?: Level, edit: Edit = {}): Level {
  const { book, options } = ctx
  const setup = stepSettings(rule, edit, options)
  const { fs, baseFS, cry, method } = setup
  const odds = probability(rule, fs, method)
  const gain = failGain(rule, method)
  const custom = edit.clicks != null && !!rule.pity
  const pityPricing = !!rule.pity && (!!edit.pity || (edit.clicks ?? 0) > rule.pity)
  const planned = pityPricing ? rule.pity + 1 : custom ? Math.max(1, edit.clicks!) : odds.mean
  const preserve = pityPricing ? 1 : custom ? 0 : odds.pities
  const protectedClicks = planned - preserve
  const stackValue = rule.fixed ? 0 : ctx.stack(baseFS)
  const stackPaid =
    options.free || pityPricing || rule.fixed ? 0 : stackValue * (1 - preserve) + cry * (book.valksCry ?? 0)
  const material = units(rule, method, planned, planned - 1, protectedClicks, c.base)
  if (rule.failure === 'manos' && !previous) material[c.base] = protectedClicks
  const direct = value(material, book, stackPaid, planned * rule.time)
  const attempt = value(units(rule, method, 1, 0, 1, c.base), book, 0, rule.time)
  const factor =
    method === 'raw'
      ? rule.failure === 'none'
        ? 0
        : 1
      : rule.failure === 'break' || rule.failure === 'manos'
        ? 0.4
        : 0
  const recoveryRate = previous ? (planned - 1) * factor : 0
  const back =
    method === 'raw' && (rule.failure === 'break' || rule.failure === 'manos') ? previous?.total : previous?.level
  const recovery = value(
    back ? addItems({}, back.items, recoveryRate) : {},
    book,
    !recoveryRate ? 0 : (previous?.level.stacks ?? 0) * recoveryRate,
    (back?.time ?? 0) * recoveryRate,
  )
  // Protection used in a lost grade excludes the guaranteed attempt.
  if (back?.items.cron && recoveryRate) {
    recovery.items.cron = back.items.cron * Math.max(0, protectedClicks - 1) * factor
    Object.assign(recovery, value(recovery.items, book, recovery.stacks, recovery.time))
  }
  if (rule.failure === 'break' && method === 'cron' && previous) {
    Object.assign(
      recovery,
      value(recovery.items, book, previous.stackPaid * factor * Math.max(0, protectedClicks - 1) * (1 - preserve)),
    )
  }
  if (rule.failure === 'manos' && previous) {
    recovery.items[c.base] =
      method === 'cron'
        ? 0.4 * (planned - 1) * (previous.level.items[c.base] ?? 0)
        : Math.max(0, protectedClicks - 1) * (previous.total.items[c.base] ?? 0)
    if (method === 'cron') recovery.items.gem = Math.max(0, protectedClicks - 1) * 0.4 * previous.level.items.gem
    Object.assign(recovery, value(recovery.items, book))
  }
  recovery.recoveryStacks = recovery.stacks
  const level = sumEstimates([direct, recovery], book)
  const accessorySteps =
    rule.failure === 'break' ? [...(previous?.accessorySteps ?? []), { rule, method, level }] : undefined
  const total = accessorySteps
    ? rangePrice(accessorySteps, 0, accessorySteps.length, book)
    : previous
      ? sumEstimates([previous.total, level], book)
      : level
  return {
    rule,
    accessorySteps,
    ...setup,
    ...odds,
    gain,
    planned,
    protectedClicks,
    pityPricing,
    custom,
    over: rule.pity ? odds.survive[Math.min(rule.pity, Math.ceil(planned))] : 0,
    stackValue,
    stackPaid,
    level,
    total,
    direct,
    recovery,
    attempt,
    materialCost: direct.total - (Number.isFinite(stackPaid) ? stackPaid : 0),
    recoveryRate,
  }
}
export function forecast(c: Choice, ctx: Context) {
  const result: Level[] = []
  for (const s of c.steps) result.push(priceLevel(c, s, ctx, result.at(-1), ctx.edits[ruleKey(c, s)]))
  return result
}
export function blackstarQuote(book: SilverBook, assumptions = defaults): BlackstarQuote | undefined {
  if (book.pri == null || book.pen == null) return
  const c = choiceOf('blackstar')!
  const rows = forecast(c, {
    book,
    stack: stackQuoter(book),
    edits: {},
    options: { ...assumptions, free: false },
  }).slice(9, 12)
  if (rows.some((r) => r.level.missing.length)) return
  return {
    pri: book.pri,
    pen: book.pen,
    tap: rows.reduce((total, row) => total + row.level.total, 0),
    saleRate: 0.845,
    permanent: assumptions.permanent,
  }
}
export function makeContext(
  prices: SilverBook,
  options = defaults,
  edits: Edits = {},
  controls: StackControls = {},
): Context {
  const book = { ...prices, cron: options.costume ? options.outfit / Math.max(1, options.yield) : prices.cron }
  const black = blackstarQuote(book, options)
  const stack = stackQuoter(book, black, controls)
  return { book, options, edits, stack }
}
