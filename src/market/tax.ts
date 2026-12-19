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
