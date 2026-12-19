import { sale } from '../market/tax';
import { sameItem } from './equipment';
import { identified, validSelection } from './identity';
import type { Build } from './model';
import type { Change } from './routes';

type SaleOption = { slot: number; id: number };
type Sale = { slot: number; gross: number };

export function saleOptions(draft: Build, changes: Change[]): SaleOption[] {
  const options = new Map<number, SaleOption>();
  const className = draft.className ?? 'Warrior';
  for (const { slot, marketEquipment, piece } of changes) {
    const before = draft.pieces[slot];
    const selection = before?.equipment;
    if (!marketEquipment || !selection || before.cost !== 0 || before.market !== undefined ||
        selection.caphras !== 0 || sameItem(selection, piece.equipment) ||
        !validSelection(selection, before, slot, className)) continue;
    const item = identified(selection.id);
    if (item?.market.includes(selection.level)) options.set(slot, { slot, id: item.id });
  }
  return [...options.values()];
}

const whole = (amount: number) => Number.isSafeInteger(amount) && amount >= 0;

export function financing(purchase: number, options: SaleOption[], sales: Sale[], fees: number, bonus: number) {
  const upfront = purchase + fees;
  if (!whole(purchase) || !whole(fees) || !whole(upfront) ||
      !Number.isFinite(bonus) || bonus < 0 || bonus > 50) return null;

  const eligible = new Set<number>();
  for (const { slot, id } of options) {
    if (!whole(slot) || !whole(id) || id === 0 || eligible.has(slot)) return null;
    eligible.add(slot);
  }

  let proceeds = 0;
  for (const { slot, gross } of sales) {
    if (!eligible.delete(slot) || !whole(gross) || gross === 0) return null;
    const payout = sale(gross, 1, 0, 0, bonus);
    if (!payout) return null;
    proceeds += payout.received;
    if (!whole(proceeds)) return null;
  }
  return { proceeds, upfront, netCost: upfront - proceeds };
}
