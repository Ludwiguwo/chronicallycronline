import { useState } from 'react';
import { Diamond, Gem, Hexagon, ImageOff, Package, Shield, Sparkles, Sword, Swords } from 'lucide-react';
import { itemIconUrl } from '../../shared/itemIcon';
import { identified } from './identity';

// The official Market CDN omits many untradeable IDs. Pearl Abyss publishes
// weapon categories and accessory families separately (docs/gear-grind-art.md).
const kharazad: Record<number, number> = { 7: 11697, 8: 12294, 9: 12140, 11: 11894 };
const ekleta: Record<number, number> = { 7: 11731, 8: 12296, 9: 12142, 11: 11896 };
const apeiron: Record<number, number> = { 7: 11733, 8: 12298, 9: 12144, 11: 11898 };
function localArt(id: number) {
  const item = identified(id);
  if (!item) return;
  if (item.name.includes('Sovereign ') && item.slot < 3) return 'new_step_1_item_' + (item.slot + 1) + '.webp';
  if (item.name.includes('Kharazad ') && kharazad[item.slot]) return kharazad[item.slot] + '.png';
  if (item.name.includes('Ekleta ') && ekleta[item.slot]) return ekleta[item.slot] + '.png';
  if (item.name.includes('Apeiron ') && apeiron[item.slot]) return apeiron[item.slot] + '.png';
  if (item.slot === 13 && item.name.includes("Vell's Heart")) return '45332.png';
  if (item.slot === 14 && item.name.startsWith("Kabua's ")) return '742269.png';
  if (item.slot === 14 && (id === 748021 || id === 930612)) return '748021.png';
  if (item.slot === 14 && (id === 748022 || id === 930613)) return '748022.png';
  if ([719897, 719898, 719899, 719900, 930601, 930602, 930603, 930604].includes(id)) return id + '.png';
}

function slotFallback(slot?: number) {
  if (slot === 0) return Sword;
  if (slot === 1) return Swords;
  if (slot !== undefined && slot >= 2 && slot <= 6) return Shield;
  if (slot !== undefined && slot >= 7 && slot <= 13) return Gem;
  if (slot === 14 || slot === 15) return Hexagon;
  if (slot === 16) return Sparkles;
  if (slot === 17) return Diamond;
  return Package;
}

export function EquipmentIcon({ id, eager = false, size }: { id: number; eager?: boolean; size?: number }) {
  const [localFailed, setLocalFailed] = useState<number>();
  const [cdnFailed, setCdnFailed] = useState<{ id: number; inGear: boolean }>();
  const file = localArt(id);
  const validId = Number.isSafeInteger(id) && id > 0;
  if (file && localFailed !== id) {
    return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
      <img key={'local:' + id} alt="" src={'/bdo/gear/' + file} loading={eager ? 'eager' : 'lazy'} onError={() => setLocalFailed(id)}/>
    </span>;
  }
  if (validId && cdnFailed?.id !== id) {
    return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
      <img key={'cdn:' + id} alt="" src={itemIconUrl(id)} referrerPolicy="no-referrer"
        loading={eager ? 'eager' : 'lazy'}
        onError={event => setCdnFailed({ id, inGear: !!event.currentTarget.closest('.gear') })}/>
    </span>;
  }
  const Fallback = cdnFailed?.id === id && cdnFailed.inGear ? slotFallback(identified(id)?.slot) : null;
  return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
    {Fallback ? <Fallback size={18}/> : <ImageOff size={17}/>}
  </span>;
}
