import type { Listing, MarketDetail } from '../../shared/market';
import type { OrderTier } from '../../shared/types';
import { formatObservedDuration } from '../lib/format';

type OrderEstimate = {
  bookReady: boolean; price: number; quantity: number; above: number; same: number; available: number;
  immediate: number; remaining: number; random: boolean; ask?: OrderTier;
  fullPrice?: number; fullCost?: number;
  nextPrice?: number; nextImmediate?: number; nextCost?: number;
  topBid?: OrderTier; immediateCost?: number; belowAsk: boolean; belowLast: boolean;
  reason?: string; sample?: string; days?: number; rate?: number; sparse?: boolean;
};

const units = (n: number) => n.toLocaleString('en-US');

export function estimateOrder(item: Listing, data: MarketDetail, selected?: number, quantity = 1): OrderEstimate {
  const { orders, volume, fetchedAt } = data;
  const offers = orders?.filter(o => o.sellers).sort((a,b) => a.price - b.price) ?? [];
  const ask = offers[0];
  const bid = orders?.filter(o => o.buyers).sort((a,b) => b.price - a.price)[0];
  const price = selected ?? ask?.price ?? bid?.price ?? item.basePrice;
  const result: OrderEstimate = { bookReady: false, price, quantity, above: 0, same: 0, available: 0, immediate: 0,
    remaining: quantity, random: false, belowAsk: false, belowLast: false };
  if (data.stale) return { ...result, reason: 'Refresh for current orders.' };
  if (data.sid !== undefined && data.sid !== item.sid) return { ...result, reason: 'Listing unavailable.' };
  if (!orders) return { ...result, reason: 'Order book unavailable.' };
  if (!Number.isSafeInteger(quantity) || quantity <= 0 || !Number.isSafeInteger(price) || price <= 0) {
    return { ...result, reason: 'Enter a positive whole price and quantity.' };
  }
  const listed = orders.reduce((sum, o) => sum + o.sellers, 0);
  if (listed !== item.currentStock) return { ...result, reason: 'Snapshots disagree. Listing shows ' +
    units(item.currentStock) + ' in stock, order book shows ' + units(listed) + '. Refresh to check.' };
  if (ask && bid && ask.price <= bid.price) return { ...result, reason: 'Buy and sell prices overlap. Refresh to check.' };
  if (price !== item.basePrice && !orders.some(row => row.price === price)) {
    return { ...result, reason: 'Choose a price from the current order book.' };
  }
  result.bookReady = true;
  result.ask = ask;
  result.topBid = bid;
  result.belowAsk = !!ask && price < ask.price;
  const age = fetchedAt - item.lastSoldTime * 1000;
  result.belowLast = item.lastSoldTime > 0 && age >= 0 && age <= 86400000 && price < item.lastSoldPrice;
  for (const row of orders) {
    if (row.price > price) result.above += row.buyers;
    if (row.price === price) result.same += row.buyers;
  }
  // Compare the selected limit with the next improvement and the first
  // price that covers the entire request, paying each ask at its own price.
  let filled = 0, cost = 0;
  for (const row of offers) {
    const take = Math.min(row.sellers, quantity - filled);
    cost += take * row.price;
    filled += take;
    const total = Number.isSafeInteger(cost) ? cost : undefined;
    if (row.price <= price) {
      result.available += row.sellers;
      result.immediate = filled;
      result.immediateCost = total;
    } else if (take && result.nextPrice === undefined) {
      result.nextPrice = row.price;
      result.nextImmediate = filled;
      result.nextCost = total;
    }
    if (filled === quantity && result.fullPrice === undefined) {
      result.fullPrice = row.price;
      result.fullCost = total;
    }
  }
  result.remaining = quantity - result.immediate;
  // Popular-item matching is possible at the upper limit. The supplier's
  // absolute ceiling can be higher than today's permitted bid.
  result.random = result.same > 0 && price === item.priceMax;
  if (!volume) {
    if (result.remaining) result.reason = 'Trade counts unavailable.';
    return result;
  }
  const hours = (fetchedAt - volume.first) / 3600000;
  if (volume.count < 2 || hours < 0.5) {
    if (result.remaining) result.reason = 'Collecting trades. Check again after ' +
      new Date(volume.first + 1800000).toLocaleString() + '.';
    return result;
  }
  result.sample = units(volume.trades) + ' traded in ' + formatObservedDuration(hours);
  result.sparse = volume.trades < 10 || hours < 24 || volume.count < 3;
  result.rate = volume.trades * 24 / hours;
  if (result.remaining) {
    if (!result.rate) result.reason = result.sample + '. No recent supply.';
    else result.days = (result.above + result.same + result.remaining) / result.rate;
  }
  return result;
}

const day = 86400000;

// Compare dated prices, never a current listing against an arbitrary
// element seven rows back. Arsha normally ends at yesterday's UTC close.
export function weeklyMove({ history, fetchedAt, stale }: MarketDetail) {
  if (stale || !history?.length) return;
  const last = history.at(-1)!;
  const to = last.timestamp;
  if (to > fetchedAt || fetchedAt - to > 2 * day) return;
  const from = to - 7 * day;
  const prior = history.find(p => p.timestamp === from);
  if (!prior || history.some((p,i) => !Number.isSafeInteger(p.price) || p.price <= 0 ||
      !Number.isSafeInteger(p.timestamp) || p.timestamp <= 0 || (i && p.timestamp <= history[i-1].timestamp))) return;
  const change = last.price - prior.price;
  return { from, to, startPrice:prior.price, endPrice:last.price, change, percent: change * 100 / prior.price };
}
