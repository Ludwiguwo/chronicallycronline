import { VALID_REGIONS, type RegionCode } from '../../shared/types';
import { validSaved } from '../events/catalog';
import { toolById, tools } from './tools';
import { useStored, type Validators } from './storage';

const defaults = ['outfits', 'market', 'gear', 'enhance'];
const validPins = (v: unknown) => Array.isArray(v) && v.length <= tools.length &&
  new Set(v).size === v.length && v.every(id => id !== 'home' && (id === 'weekly' || toolById.has(id)));
const validRegion = (v: unknown): v is RegionCode => typeof v === 'string' && VALID_REGIONS.has(v);
const validTheme = (v: unknown): v is 'dark' | 'light' => v === 'light' || v === 'dark';
const validName = (v: unknown) => typeof v === 'string' && v.length <= 24;

export const validators: Validators = {
  pins: validPins, region: validRegion, theme: validTheme, name: validName,
  'events.eu': validSaved, 'events.na': validSaved,
};

function legacy(key: string) {
  try { return localStorage.getItem(key); } catch { return null; }
}

const savedRegion = legacy('bdocrons:region');
const savedTheme = legacy('chronicallycronline:theme');

export function normalizedPins(pins: string[]) {
  return [...new Set(pins.map(id => id === 'weekly' ? 'tasks' : id))];
}

export function useProfile() {
  const [theme, setTheme] = useStored<'dark' | 'light'>('theme', validTheme(savedTheme) ? savedTheme : 'dark', validTheme);
  const [region, setRegion] = useStored<RegionCode>('region', validRegion(savedRegion) ? savedRegion : 'eu', validRegion);
  const [savedPins, setPins] = useStored('pins', defaults, validPins);
  const [name, setName] = useStored('name', '', validName);
  const pins = normalizedPins(savedPins);
  const toggle = (id: string) => setPins(prev => {
    const current = normalizedPins(prev);
    return current.includes(id) ? current.filter(p => p !== id) : [...current, id];
  });
  return { theme, setTheme, region, setRegion, pins, toggle, name, setName };
}

export type Profile = ReturnType<typeof useProfile>;
