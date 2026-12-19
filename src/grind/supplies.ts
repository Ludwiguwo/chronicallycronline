import { conflicts, itemFor } from './catalog';
import type { Supply, SupplyItem, SupplyPreset } from './supplyTypes';

export const MAX_SUPPLIES = 40;
export const MAX_USES = 1_000_000;
export const MAX_UNIT = 1_000_000_000;
export const MAX_NAME = 80;
export const MAX_PRESET_NAME = 32;

export function autoUses(minutes: number, durationMs: number): number {
  return durationMs > 0 && minutes > 0 ? Math.ceil(durationMs / (minutes * 60_000)) : 0;
}

// A saved session carries its own effect duration and price. Only re-estimate
// the number of uses when the player changes that session's length.
export function setDuration(lines: Supply[], durationMs: number): Supply[] {
  return lines.map(line => line.automatic && line.minutes
    ? { ...line, uses: autoUses(line.minutes, durationMs) }
    : line);
}

function newLine(item: SupplyItem, durationMs: number): Supply {
  const { key, name, minutes, vendor } = item;
  return {
    key, name, minutes, automatic: !!minutes,
    uses: minutes ? autoUses(minutes, durationMs) : vendor === 0 ? 0 : null,
    unit: vendor ?? null, source: vendor === undefined ? 'missing' : 'vendor',
  };
}

export function addSupply(lines: Supply[], item: SupplyItem, durationMs: number): Supply[] {
  const kept = lines.filter(line => {
    const current = itemFor(line.key);
    return current ? !conflicts(current, item) : line.key !== item.key;
  });
  return kept.length >= MAX_SUPPLIES ? lines : [...kept, newLine(item, durationMs)];
}

// Presets keep explicit price choices. A repeated session starts with
// fresh prices, even if the old receipt had a manual or free supply.
export function recall(lines: Supply[], durationMs: number, keepPrices = true): Supply[] {
  return lines.map(({ key, name, source, unit }) => {
    const item = itemFor(key);
    const line: Supply = item ? newLine(item, durationMs)
      : { key, name, automatic: false, uses: null, unit: null, source: 'missing' };
    return keepPrices && (source === 'manual' || source === 'free') ? { ...line, source, unit } : line;
  });
}

export function makePreset(slot: number, name: string, lines: Supply[]): SupplyPreset {
  return { slot, name: name.trim(), lines: recall(lines, 0) };
}

export function supplyTotals(lines: Supply[] = []) {
  let total = 0;
  let partial = false;
  for (const { uses, unit } of lines) {
    if (uses === null || (uses > 0 && unit === null)) partial = true;
    else total += uses * (unit ?? 0);
  }
  return { total, partial };
}

function count(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

function label(value: unknown, max: number): value is string {
  return typeof value === 'string' && value.length <= max && !!value.trim();
}

function validLine(value: unknown, durationMs: number): value is Supply {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const { key, name, minutes, automatic, uses, unit, source, checkedAt } = value as Partial<Supply>;
  if (!label(key, MAX_NAME) || !label(name, MAX_NAME) || typeof automatic !== 'boolean'
    || (uses !== null && !count(uses, MAX_USES)) || (unit !== null && !count(unit, MAX_UNIT))) return false;

  const item = itemFor(key);
  if (!item && !/^custom-[a-zA-Z0-9-]+$/.test(key)) return false;
  // Validate the snapshot without repricing it or substituting today's duration.
  if (item?.minutes) {
    if (!count(minutes, 1440) || !minutes || (automatic && uses !== autoUses(minutes, durationMs))) return false;
  } else if (minutes !== undefined || automatic) return false;

  if (item?.vendor === 0) return source === 'vendor' && unit === 0 && uses !== null && checkedAt === undefined;
  if (source === 'market' || source === 'stale') {
    return !!item?.marketId && !!unit && count(checkedAt, 8_640_000_000_000_000);
  }
  if (checkedAt !== undefined) return false;
  switch (source) {
    case 'manual': return !!unit;
    case 'vendor': return !!item?.vendor && !!unit;
    case 'missing': return unit === null;
    case 'free': return unit === 0;
    default: return false;
  }
}

export function validSupplies(value: unknown, durationMs: number): value is Supply[] {
  if (!Array.isArray(value) || value.length > MAX_SUPPLIES) return false;
  const keys = new Set<string>();
  const items: SupplyItem[] = [];
  for (const line of value) {
    if (!validLine(line, durationMs) || keys.has(line.key)) return false;
    keys.add(line.key);
    const item = itemFor(line.key);
    if (item) {
      if (items.some(other => conflicts(item, other))) return false;
      items.push(item);
    }
  }
  return Number.isSafeInteger(supplyTotals(value).total);
}

export function validPresets(value: unknown): value is SupplyPreset[] {
  if (!Array.isArray(value) || value.length > 3) return false;
  const slots = new Set<number>();
  for (const preset of value) {
    if (!preset || !count(preset.slot, 3) || !preset.slot || slots.has(preset.slot)
      || !label(preset.name, MAX_PRESET_NAME) || !validSupplies(preset.lines, 0)) return false;
    slots.add(preset.slot);
  }
  return true;
}
