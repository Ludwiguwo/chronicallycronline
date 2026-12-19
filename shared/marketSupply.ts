// Outfit and Market planning use the same conservative lifetime scale.
// Last sale time can signal activity but says nothing about the bundle size.
export function computePriorSalesPerDay(
  totalTrades: number,
  hoursSinceLastSale: number | null,
): number {
  const lifetimeDaily = totalTrades / 4500;

  if (hoursSinceLastSale === null) {
    return Math.max(0.02, lifetimeDaily * 0.4);
  }

  const hrs = Math.max(0, hoursSinceLastSale);
  let activity = 1.0;
  if (hrs <= 24) activity = 1.0;
  else if (hrs <= 72) activity = 0.85;
  else if (hrs <= 168) activity = 0.6;
  else if (hrs <= 336) activity = 0.3;
  else activity = 0.08;

  return Math.max(0.02, lifetimeDaily * activity);
}
