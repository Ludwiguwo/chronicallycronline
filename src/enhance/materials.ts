import { equipmentModifiers } from '../gear/catalog';
import type { Prices } from '../gear/prices';
import type { Selection } from './target';

type Ingredient = { name: string; count: number; id?: number };
export type Materials = {
  label: string; parts: Ingredient[]; wear?: number;
};

const ingredient = (id: number, name: string, count = 1): Ingredient => ({ id, name, count });
const sharp = (n: number) => ingredient(4998, 'Sharp Black Crystal Shard', n);
const caphras = (n: number) => ingredient(721003, 'Caphras Stone', n);
const dawn = (n: number) => ingredient(820979, 'Essence of Dawn', n);
const concentrated = ingredient(16004, 'Concentrated Magical Black Stone');
const gem = (n: number) => ingredient(4987, 'Concentrated Magical Black Gem', n);
const mass = { name: 'Mass of Pure Magic', count: 1 };

export function materialsFor({ family, tier, item }: Selection): Materials {
  const { level } = tier;
  const direct = (part: Ingredient, wear?: number) => ({
    parts: [part], label: part.name + (part.count === 1 ? '' : ' x' + part.count), wear,
  });
  const base = equipmentModifiers(item).find(i => !i.reform && i.name.length < item.name.length) ?? item;
  switch (family) {
    case 'sovereign':
      return direct(ingredient(820934, 'Primordial Black Stone'), 20);
    case 'edana':
      return { label: "Edana's Black Stone", wear: 20,
        parts: [{ name: 'Piece of Edana', count: 1 }, sharp(3), caphras(20)] };
    case 'kharazad':
      return level === 10 ? { label: 'Dawn Black Stone', parts: [dawn(20)], wear: 20 }
        : direct(dawn([0, 1, 2, 3, 4, 6, 8, 10, 12, 15][level]), 20);
    case 'ekleta': {
      const part = item.name.split(' ').at(-1)!;
      const id = 821421 + ['Necklace', 'Earring', 'Ring', 'Belt'].indexOf(part);
      return { label: 'Causality Shardstone - ' + part, wear: 20,
        parts: [ingredient(id, 'Twilight of the End - ' + part, 5), caphras(10), ingredient(4918, 'Magical Shard', 10), dawn(10)] };
    }
    case 'apeiron':
    case 'accessory':
      return direct({ name: base.name, count: 1, id: base.tiers[0].market?.id }, family === 'apeiron' ? 20 : 0);
    case 'origin':
      return { label: 'Flawless Chaotic Black Stone', parts: [sharp(2), mass, caphras(10)], wear: 30 };
    case 'blackstar':
      return level > 15 ? { label: 'Flawless Magical Black Stone', parts: [sharp(2), mass], wear: 20 }
        : direct(concentrated, 10);
    case 'equipment':
      return level > 15 ? direct(concentrated, 10) : direct(ingredient(16001, 'Black Stone'), 5);
    case 'preonne':
      return direct(gem(14 + level));
    case 'lifeAccessory':
      if (item.name.startsWith('Manos ')) return direct(gem([0, 10, 11, 13, 16, 20][level]), 0);
      return { label: (item.name.startsWith('Loggia ') ? '' : 'Concentrated Magical ') + 'Black Gem', parts: [], wear: 0 };
    case 'lifeClothes':
      return { label: level <= 15 ? 'Black Gem' : 'Concentrated Magical Black Gem', parts: [] };
    case 'tuvala':
      if (item.slots[0] >= 7) {
        if (level <= 5) return direct({ name: item.name, count: 1 }, 0);
        return { label: level === 6 ? 'Essence of Ascent - Accessory' : 'Essence of Dawn', parts: [] };
      }
      return { label: level <= 20 ? 'Time-filled Black Stone' : level > 21 ? concentrated.name :
        'Essence of Ascent - ' + (item.slots[0] < 3 ? 'Weapon' : 'Armor'), parts: [] };
    default:
      return { label: 'Check the material in game', parts: [] };
  }
}

export function exactPrice(prices: Prices, id: number, name: string, sid = 0) {
  const row = prices.get(id + ':' + sid);
  if (row && row.id === id && row.sid === sid && row.name === name &&
      row.minEnhance === sid && row.maxEnhance === sid &&
      Number.isSafeInteger(row.basePrice) && row.basePrice > 0) return row;
}

export function supplyCost(material: Materials, grade: number, prices: Prices) {
  const parts = material.parts.map(p => ({
    ...p, quote: p.id ? exactPrice(prices, p.id, p.name) : undefined,
  }));
  const materials = parts.length && parts.every(p => p.quote)
    ? parts.reduce((s, p) => s + p.count * p.quote!.basePrice, 0) : undefined;
  const fragments = material.wear ? Math.ceil(material.wear / [10, 5, 2, 1, 1, 1][grade]) : 0;
  const memory = fragments ? exactPrice(prices, 44195, 'Memory Fragment') : undefined;
  const repair = memory ? fragments * memory.basePrice : material.wear === 0 ? 0 : undefined;
  return { parts, materials, fragments, memory, repair };
}
