import { estimateOrder } from './preorderModel';
import type { MarketDetail, MarketQuotes } from '../../shared/market';
import type { RegionCode } from '../../shared/types';
import type { defaults } from './validation';

export function fameBonus(points: number) {
  return points >= 7000 ? 1.5 : points >= 4000 ? 1 : points >= 1000 ? 0.5 : 0;
}

export function bonusPercent(bonus: typeof defaults, pass = false) {
  return (bonus.valuePack ? 30 : 0) + (bonus.ring || pass ? 5 : 0) + fameBonus(bonus.fame ?? 0) + bonus.extra;
}

export type TaxMode = 'standard' | 'exempt' | 'pearl';

// Keep the commission in millionths so flooring the payout and rounding the
// minimum unit price up stay exact, even on multi-trillion silver listings.
export function sale(price: number, quantity: number, cost: number, target: number, bonus: number, basis: 'batch' | 'unit' = 'unit', mode: TaxMode = 'standard') {
  const gross = price * quantity;
  const spent = basis === 'batch' ? cost : cost * quantity;
  if (![price, quantity, cost, target, gross, spent].every(v => Number.isSafeInteger(v) && v >= 0) ||
      quantity < 1 || bonus < 0 || bonus > 50 || !Number.isFinite(bonus)) return null;
  const millionths = mode === 'exempt' ? 1000000n : mode === 'pearl' ? 650000n :
    65n * (10000n + BigInt(Math.round(bonus * 100)));
  const received = Number(BigInt(gross) * millionths / 1_000_000n);
  const perUnit = millionths * BigInt(quantity);
  const required = (net: number) => (BigInt(net) * 1_000_000n + perUnit - 1n) / perUnit;
  return {
    gross, received, tax: gross - received, profit: received - spent,
    percentKept: Number(millionths) / 10_000,
    breakEven: required(spent), targetPrice: required(target),
  };
}

// Reverse mode solves for a whole unit price, then settles that actual listing.
// Round only the final payout. Assign any fractional carry to the bonus line.
export function receipt(amount: string, count: string, cost: string, targetMode: boolean, bonus: number, pack: boolean,
  basis: 'batch' | 'unit' = 'unit', mode: TaxMode = 'standard') {
  const unknownCost = cost === '';
  if (![amount, count, ...(unknownCost ? [] : [cost])].every(v => /^\d+$/.test(v))) return null;
  const quantity = Number(count);
  const target = targetMode ? Number(amount) : 0;
  const unit = targetMode ? Number(sale(0, quantity, Number(cost), target, bonus, basis, mode)?.targetPrice) : Number(amount);
  const result = sale(unit, quantity, Number(cost), target, bonus, basis, mode);
  if (!result) return null;
  const base = mode === 'exempt' ? result.gross : Number(BigInt(result.gross) * 65n / 100n);
  const alternate = mode !== 'standard' ? result : sale(unit, quantity, Number(cost), target, Math.round((bonus + (pack ? -30 : 30)) * 100) / 100, basis, mode);
  if (!alternate) return null;
  const packImpact = Math.abs(result.received - alternate.received);
  return {
    ...result,
    profit: unknownCost ? null : result.profit,
    breakEven: unknownCost ? null : result.breakEven,
    unit, deduction: result.gross - base, bonus: result.received - base, packImpact,
  };
}

// A new receipt needs an exact, recent listing. Saved and manual receipts
// retain their own price when the regional quote is no longer available.
export function exactQuote(data: MarketQuotes | undefined, region: RegionCode, id: number, sid: number, now = Date.now()) {
  if (!data || data.region !== region || data.stale || !Number.isSafeInteger(data.fetchedAt) ||
      now - data.fetchedAt > 30 * 60000 || data.fetchedAt > now + 300000) return;
  const matches = data.variants.filter(row => row.id === id && row.sid === sid);
  if (matches.length === 1 && Number.isSafeInteger(matches[0].basePrice) && matches[0].basePrice > 0) return matches[0];
}

// Compare only units the top buyer level can absorb. Never apply the
// buyer price to the rest of the batch or edit the player's receipt.
export function compareBid(data: MarketDetail | undefined, region: RegionCode, id: number, sid: number,
  quantity: number, bonus: number, mode: TaxMode, now = Date.now()) {
  const item = exactQuote(data, region, id, sid, now);
  if (!item || !data || (data.sid ?? (data.variants.length === 1 ? item.sid : undefined)) !== sid) return;
  const { topBid } = estimateOrder(item, data, item.basePrice, quantity);
  if (!topBid) return;
  const { price, buyers } = topBid;
  const matched = Math.min(quantity, buyers);
  const bid = sale(price, matched, 0, 0, bonus, 'unit', mode);
  const base = sale(item.basePrice, matched, 0, 0, bonus, 'unit', mode);
  if (!bid || !base) return;
  return { price, buyers, quantity:matched, remaining:quantity - matched, net:bid.received,
    basePrice:item.basePrice, baseNet:base.received, delta:bid.received - base.received };
}
