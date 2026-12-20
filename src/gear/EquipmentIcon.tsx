import { useState } from 'react';
import { ItemIcon } from '../components/ItemIcon';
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

export function EquipmentIcon({ id, eager = false, size }: { id: number; eager?: boolean; size?: number }) {
  const [failed, setFailed] = useState<number>();
  const file = localArt(id);
  if (!file || id === failed) return <ItemIcon id={id} size={size} eager={eager}/>;
  return <span aria-hidden="true" className="item-icon" style={{ width: size }}>
    <img key={id} alt="" src={'/bdo/gear/' + file} loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(id)}/>
  </span>;
}
