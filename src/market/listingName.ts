import type { Listing } from '../../shared/market';
import { armorTier } from '../gear/quote';

const levels = ['Base', 'PRI', 'DUO', 'TRI', 'TET', 'PEN'];
export function listingName(v: Listing, category?: number) {
  if (v.minEnhance !== v.maxEnhance) return `+${v.minEnhance} to +${v.maxEnhance}`;
  if (category === 20 && levels[v.sid]) return levels[v.sid];
  if (v.sid >= 16 && v.sid <= 20) return levels[v.sid - 15] + ' (+' + v.sid + ')';
  return armorTier(v) ?? (v.sid === 0 ? 'Base' : '+' + v.sid);
}
