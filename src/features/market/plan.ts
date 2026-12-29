type Offer = { id: number; yield: number; price: number; stock: number }
type Step = { id: number; count: number; previous: Step | undefined }
type DeliveryLot = { id: number; available: number; unitProfit: number; units: number; cost: number }
type Supplies = { cords: number; powder: number; cost: number }

/** Optimize a fixed daily order. Different dishes must be packed separately,
 * so a mixed order can use fewer cords than a single large batch. */
export function deliveryPlan<T extends DeliveryLot>(
  choices: T[],
  boxes: number,
  pack: (n: number) => Supplies,
  powderStock = Infinity,
) {
  if (!Number.isInteger(boxes) || boxes < 1 || boxes > 500) return null
  if (powderStock !== Infinity && (!Number.isSafeInteger(powderStock) || powderStock < 0)) return null
  const lots = choices
    .filter((v) => v.available > 0 && v.units > 0 && Number.isSafeInteger(v.unitProfit))
    .sort((a, b) => b.unitProfit - a.unitProfit || b.available - a.available || a.id - b.id)
  if (lots.reduce((sum, v) => sum + v.available, 0) < boxes) return null
  const supplies = Array.from({ length: boxes + 1 }, (_, n) => pack(n))
  const buy: { recipe: T; boxes: number }[] = []
  let left = boxes
  // Only keep the extra dimension when the stock limit can change the plan.
  const limited = powderStock < supplies[boxes].powder
  if (supplies[boxes].cost === 0 && !limited) {
    for (const recipe of lots) {
      const count = Math.min(left, recipe.available)
      buy.push({ recipe, boxes: count })
      left -= count
      if (!left) break
    }
  } else {
    const stride = boxes + 1
    let budget = limited ? powderStock : 0
    const profit = new Float64Array(stride * (budget + 1)).fill(-Infinity)
    const used: Uint16Array[] = []
    for (let b = 0; b <= budget; b++) profit[b * stride] = 0
    for (const lot of lots) {
      const counts = new Uint16Array(profit.length)
      for (let n = boxes; n > 0; n--) {
        const cap = Math.min(n, lot.available)
        for (let b = 0; b <= budget; b++) {
          const index = b * stride + n
          for (let count = 1; count <= cap; count++) {
            const powder = limited ? supplies[count].powder : 0
            if (powder > b) break
            const value = profit[index - count - powder * stride] + lot.unitProfit * count - supplies[count].cost
            if (value > profit[index]) {
              profit[index] = value
              counts[index] = count
            }
          }
        }
      }
      used.push(counts)
    }
    if (!Number.isFinite(profit[budget * stride + boxes])) return null
    for (let i = lots.length - 1; i >= 0 && left > 0; i--) {
      const count = used[i][budget * stride + left]
      if (count) buy.push({ recipe: lots[i], boxes: count })
      left -= count
      if (limited) budget -= supplies[count].powder
    }
    buy.reverse()
  }
  if (left) return null
  let cost = 0,
    revenue = 0,
    cords = 0,
    powder = 0,
    packing = 0
  for (const entry of buy) {
    const { recipe, boxes: n } = entry
    const materials = recipe.units * recipe.cost
    cost += materials * n + supplies[n].cost
    revenue += (recipe.unitProfit + materials) * n
    cords += supplies[n].cords
    powder += supplies[n].powder
    packing += supplies[n].cost
  }
  if (!Number.isSafeInteger(cost) || !Number.isSafeInteger(revenue)) return null
  return { buy, cost, revenue, cords, powder, packing, profit: revenue - cost }
}

/** Minimum total cost to meet the target from available lots, including
 * mixed yields. Quantities are indivisible and stock is a hard limit. */
export function orderPlan(offers: Offer[], target: number) {
  if (!Number.isInteger(target) || target < 1 || target > 10000) return null
  const costs = new Float64Array(target + 1).fill(Infinity)
  const quantities = new Uint32Array(target + 1)
  const trace: (Step | undefined)[] = new Array(target + 1)
  const remaining = new Map<number, number>()
  costs[0] = 0
  for (const item of offers.toSorted((a, b) => a.price - b.price)) {
    if (
      !Number.isSafeInteger(item.price) ||
      item.price <= 0 ||
      !Number.isInteger(item.yield) ||
      item.yield <= 0 ||
      !Number.isInteger(item.stock) ||
      item.stock <= 0
    )
      continue
    // More expensive lots of the same size cannot improve the answer
    // beyond the point at which cheaper stock already covers the target.
    const cap = remaining.get(item.yield) ?? Math.ceil(target / item.yield)
    let available = Math.min(cap, item.stock)
    remaining.set(item.yield, cap - available)
    for (let block = 1; available > 0; block *= 2) {
      const count = Math.min(available, block)
      available -= count
      const value = item.yield * count,
        price = item.price * count
      // Iterate backwards so a stock block can be used at most once.
      for (let from = target - 1; from >= 0; from--) {
        if (!Number.isFinite(costs[from])) continue
        const to = Math.min(target, from + value)
        if (costs[from] + price >= costs[to]) continue
        costs[to] = costs[from] + price
        quantities[to] = quantities[from] + value
        trace[to] = { id: item.id, count, previous: trace[from] }
      }
    }
  }
  if (!Number.isSafeInteger(costs[target])) return null
  const buy = new Map<number, number>()
  for (let step = trace[target]; step; step = step.previous) buy.set(step.id, (buy.get(step.id) ?? 0) + step.count)
  return {
    total: costs[target],
    produced: quantities[target],
    buy: [...buy].map(([id, count]) => ({ id, count })),
  }
}
