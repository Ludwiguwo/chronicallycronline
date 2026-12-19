import type { Piece } from './model';
import type { Effects } from './workspace';

export type Solare = { name: string; gems: [string, string] };

type SolareItem = {
  slot: number;
  name: string;
  ap?: number;
  aap?: number;
  dp?: number;
  effects: Effects;
};

// Arena equipment uses the persisted slot order in model.ts. Rings and earrings
// share their first slot's catalog.
const items: readonly SolareItem[] = [
  { slot: 0, name: '[AoS] Resolute Longsword', ap: 131,
    effects: { accuracy: 208, attackSpeedLevel: 3, castSpeedLevel: 3, critDamage: 2, monster: 20, pvp: 20 } },
  { slot: 1, name: '[AoS] Resolute Greatsword', aap: 131,
    effects: { critDamage: 3, monster: 12, pvp: 12 } },
  { slot: 2, name: '[AoS] Resolute Shield', ap: 45, dp: 7,
    effects: { accuracy: 4, visibleDr: 7, allResistance: 10, hp: 900, stamina: 100, specialDamage: 10 } },
  { slot: 3, name: '[AoS] Resolute Helmet - Damage Reduction', dp: 80,
    effects: { visibleDr: 52, hiddenDr: 22, evasion: 28, hiddenEvasion: 60, allResistance: 5, hp: 100 } },
  { slot: 3, name: '[AoS] Resolute Helmet - Evasion', dp: 80,
    effects: { visibleDr: 47, hiddenDr: 17, evasion: 33, hiddenEvasion: 98, allResistance: 5, hp: 100 } },
  { slot: 4, name: '[AoS] Resolute Armor - Damage Reduction', dp: 89,
    effects: { visibleDr: 49, hiddenDr: 45, evasion: 40, hiddenEvasion: 53, hp: 300, mp: 100 } },
  { slot: 4, name: '[AoS] Resolute Armor - Evasion', dp: 89,
    effects: { visibleDr: 49, hiddenDr: 24, evasion: 40, hiddenEvasion: 135, hp: 300, mp: 100 } },
  { slot: 5, name: '[AoS] Resolute Gloves - Damage Reduction', dp: 62,
    effects: { accuracy: 50, visibleDr: 36, hiddenDr: 19, evasion: 26, hiddenEvasion: 78, hp: 100 } },
  { slot: 5, name: '[AoS] Resolute Gloves - Evasion', dp: 62,
    effects: { accuracy: 50, visibleDr: 29, hiddenDr: 17, evasion: 33, hiddenEvasion: 118, hp: 100 } },
  { slot: 6, name: '[AoS] Resolute Shoes - Damage Reduction', dp: 79,
    effects: { visibleDr: 36, hiddenDr: 41, evasion: 43, hiddenEvasion: 45, hp: 100, moveSpeedLevel: 1 } },
  { slot: 6, name: '[AoS] Resolute Shoes - Evasion', dp: 79,
    effects: { visibleDr: 34, hiddenDr: 14, evasion: 45, hiddenEvasion: 105, hp: 100, moveSpeedLevel: 1 } },
  { slot: 7, name: '[AoS] Resolute Necklace', ap: 30, effects: { accuracy: 20 } },
  { slot: 8, name: '[AoS] Resolute Belt', ap: 20, effects: { accuracy: 12 } },
  { slot: 9, name: '[AoS] Resolute Ring', ap: 20, effects: { accuracy: 12 } },
  { slot: 11, name: '[AoS] Resolute Earring - Max HP', ap: 15, effects: { accuracy: 10, hp: 250 } },
  { slot: 11, name: "[AoS] Resolute Earring - Black Spirit's Rage Recovery", ap: 15,
    effects: { accuracy: 10, bsrRecovery: 0.3 } },
];

const hoom = '[AoS] HAN Combined Magic Crystal - Hoom';
const macalod = '[AoS] HAN Combined Magic Crystal - Macalod';
const infinity = '[AoS] Magic Crystal of Infinity - Max HP';
const providence = "[AoS] Pilgrim's Crystal: Providence";
const sail = "[AoS] Missing Captain's Crystal - Sail";
const plunder = "[AoS] Time Spirit's Crystal - Plunder";
const wave = "[AoS] Secrua's Wave Crystal";
const flaming = "[AoS] Secrua's Flaming Crystal";
const olucas = '[AoS] Glorious Crystal of Gallantry - Olucas';
const darkness = '[AoS] Crystal of Sacred Darkness';
const corrupted = '[AoS] Corrupted Light Crystal';
const resolute = '[AoS] Glorious Crystal of Gallantry - Resolute';

const gemsBySlot: readonly (readonly string[])[] = [
  [hoom, macalod, wave, flaming],
  [olucas, hoom, macalod, darkness, corrupted],
  [hoom, macalod, resolute],
  [hoom, macalod, providence],
  [hoom, macalod, infinity],
  [hoom, macalod, plunder],
  [hoom, macalod, sail],
];

const gemEffects: Readonly<Record<string, Effects>> = {
  [hoom]: { allResistance: 1, dr: 3, evasion: 5, hp: 75, accuracy: 2 },
  [macalod]: { all: 3, stamina: 30, combatExp: 3 },
  [infinity]: { hp: 750 },
  [providence]: { hp: 250, hpRecovery: 50 },
  [sail]: { moveSpeed: 2.5, stamina: 200 },
  [plunder]: { attackSpeed: 1.5, critRate: 6, castSpeed: 1.5, all: 3 },
  [wave]: { hp: 250, pvp: 1 },
  [flaming]: { specialDamage: 5 },
  [olucas]: { accuracy: 3, attackSpeed: 1, castSpeed: 1, human: 7, pvp: 7 },
  [darkness]: { all: 3, airDamage: 12, backDamage: 12, downDamage: 12 },
  [corrupted]: { all: 2, critDamage: 11 },
  [resolute]: { hp: 250, accuracy: 27, pvp: 2 },
};

export function solareOptions(slot: number, className: string): string[] {
  if (slot >= 0 && slot < 3 && className !== 'Warrior') return [];
  const catalogSlot = slot === 10 || slot === 12 ? slot - 1 : slot;
  return items.filter(item => item.slot === catalogSlot).map(item => item.name);
}

export function solareGems(slot: number): string[] {
  return [...(gemsBySlot[slot] ?? [])];
}

function validGems(gems: unknown, slot: number): gems is Solare['gems'] {
  const options = gemsBySlot[slot] ?? [];
  const validGem = (name: unknown) => name === '' || (typeof name === 'string' && options.includes(name));
  return Array.isArray(gems) && gems.length === 2 && validGem(gems[0]) && validGem(gems[1]);
}

export function solarePiece(selection: Solare): Piece {
  const item = items.find(entry => entry.name === selection.name);
  if (!item || !validGems(selection.gems, item.slot)) throw new RangeError('Invalid Arena of Solare selection');
  return {
    name: item.name, cost: 0, ap: item.ap ?? 0, aap: item.aap ?? 0, dp: item.dp ?? 0,
    all: 0, monster: 0, dr: 0,
    solare: { name: item.name, gems: [...selection.gems] },
  };
}

export function solareEffects(selection: Solare): Effects {
  const item = items.find(entry => entry.name === selection.name);
  if (!item || !validGems(selection.gems, item.slot)) return {};
  const effects = { ...item.effects };
  for (const gem of selection.gems) {
    if (!gem) continue;
    for (const [stat, amount] of Object.entries(gemEffects[gem])) {
      if (amount !== undefined) effects[stat] = (effects[stat] ?? 0) + amount;
    }
  }
  return effects;
}

export function validSolare(piece: Piece, slot: number, className: string): boolean {
  const selection = piece?.solare;
  if (!selection || typeof selection !== 'object' || Array.isArray(selection) ||
      Object.keys(selection).some(key => key !== 'name' && key !== 'gems') ||
      !solareOptions(slot, className).includes(selection.name) || !validGems(selection.gems, slot) ||
      piece.equipment !== undefined || piece.market !== undefined) return false;

  const canonical = solarePiece(selection);
  return piece.name === canonical.name && piece.cost === canonical.cost &&
    piece.ap === canonical.ap && piece.aap === canonical.aap && piece.dp === canonical.dp &&
    piece.all === canonical.all && piece.monster === canonical.monster && piece.dr === canonical.dr;
}
