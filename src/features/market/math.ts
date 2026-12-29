export type TaxSettings = { valuePack: boolean; fame: number; bonus: number; customRate: number | null }
export const standardTax: TaxSettings = { valuePack: true, fame: 0, bonus: 0, customRate: null }
export const saleRate = (tax: TaxSettings) =>
  tax.customRate === null
    ? Math.min(1, 0.65 * (1 + ((tax.valuePack ? 30 : 0) + tax.fame + tax.bonus) / 100))
    : Math.min(1, Math.max(0, tax.customRate / 100))
export function sale(price: number, quantity: number, unitCost: number, tax: TaxSettings) {
  const gross = price * quantity,
    cost = unitCost * quantity
  if (![price, quantity, unitCost, gross, cost].every((v) => Number.isSafeInteger(v) && v >= 0) || !quantity)
    return null
  // Integer arithmetic preserves the final silver at large stacks and prices.
  const rate = Math.round(saleRate(tax) * 1_000_000)
  if (!Number.isFinite(rate) || rate <= 0) return null
  const net = Number((BigInt(gross) * BigInt(rate)) / 1_000_000n)
  const divisor = BigInt(quantity) * BigInt(rate)
  const breakEven = Number((BigInt(cost) * 1_000_000n + divisor - 1n) / divisor)
  const profit = net - cost
  return {
    gross,
    cost,
    net,
    profit,
    rate: rate / 1_000_000,
    fees: gross - net,
    breakEven,
    margin: net ? (profit / net) * 100 : null,
    roi: cost ? (profit / cost) * 100 : null,
  }
}
export const allowance = (contribution: number, delivered: number) =>
  Math.max(0, Math.floor(contribution / 2) - delivered)
export function boxPayout(base: number, mastery: number) {
  // Imperial NPCs pay 250% of the trade value. The mastery bonus is
  // expressed as a percentage of the underlying trade value.
  return Math.floor((base * (25000 + Math.round(mastery * 100))) / 25000)
}
export function delivery(base: number, mastery: number, boxes: number, units: number, price: number, packing: number) {
  const perBox = boxPayout(base, mastery)
  const required = boxes * units,
    cost = price * required + packing * boxes,
    revenue = perBox * boxes
  return {
    perBox,
    required,
    cost,
    revenue,
    profit: revenue - cost,
    breakEven: units > 0 ? Math.floor((perBox - packing) / units) : null,
  }
}
export function exchangeAmounts(target: number, unitsIn: number, unitsOut: number) {
  if (![target, unitsIn, unitsOut].every((n) => Number.isSafeInteger(n) && n > 0)) return null
  const batches = Math.ceil(target / unitsOut)
  const required = batches * unitsIn
  const produced = batches * unitsOut
  if (!Number.isSafeInteger(required) || !Number.isSafeInteger(produced)) return null
  return { batches, required, produced, surplus: produced - target }
}
export function exchange(target: number, unitsIn: number, unitsOut: number, unitPrice: number, extras = 0) {
  const amounts = exchangeAmounts(target, unitsIn, unitsOut)
  if (!amounts || ![unitPrice, extras].every((v) => Number.isSafeInteger(v) && v >= 0)) return null
  const costPerBatch = unitPrice * unitsIn + extras
  const total = amounts.batches * costPerBatch
  if (!Number.isSafeInteger(total)) return null
  return { ...amounts, unitCost: costPerBatch / unitsOut, total }
}
export function numberFrom(value: string, limit = 1_000_000_000_000) {
  const n = Number(value.replace(/[ ,]/g, ''))
  return Number.isFinite(n) ? Math.min(limit, Math.max(0, Math.trunc(n))) : 0
}

/** Compare two uses of materials already in storage. The NPC payout has
 * packing deducted. Selling uses market quotes and one settlement per item. */
export function deliveryComparison(
  afterPacking: number,
  stacks: readonly { price: number; quantity: number }[],
  settings: TaxSettings,
) {
  if (!Number.isSafeInteger(afterPacking) || !stacks.length) return null
  let market = 0
  for (const stack of stacks) {
    const payment = sale(stack.price, stack.quantity, 0, settings)
    if (!payment) return null
    market += payment.net
  }
  const advantage = afterPacking - market
  return Number.isSafeInteger(market) && Number.isSafeInteger(advantage) ? { afterPacking, market, advantage } : null
}
