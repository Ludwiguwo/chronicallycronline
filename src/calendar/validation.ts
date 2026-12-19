import { REGIONS } from '../../shared/types';
import { byId, catalog, legacy, originId } from './catalog';
import type { Period } from './schedule';

export interface Task {
  id: string;
  label: string;
  period: Period | 'once';
  doneUntil: number;
  count?: number;
  steps?: number;
  target?: number;
  sunday?: boolean;
  hidden?: boolean;
}

// Reserve room for defaults even when all 200 legacy slots were used.
export const taskLimit = 200;
export const builtins = new Set([...catalog.map(t => t.id), ...legacy]);
export const isCustom = (task: Task) => !builtins.has(task.id);
export function validTasks(value: unknown): value is Task[] {
  return Array.isArray(value) && value.length <= taskLimit + builtins.size &&
    value.every(t => t && typeof t.id === 'string' && /^[a-z0-9-]{1,60}$/.test(t.id) &&
      typeof t.label === 'string' && t.label.trim() && t.label.length <= 100 &&
      (byId.has(t.id) ? byId.get(t.id)?.period === t.period : t.period === 'daily' || t.period === 'weekly') &&
      (t.hidden === undefined || typeof t.hidden === 'boolean') &&
      (t.sunday === undefined || (t.period === 'weekly' && typeof t.sunday === 'boolean')) &&
      (t.target === undefined || (Number.isInteger(t.target) && t.target >= 1 && t.target <= 99)) &&
      (t.count === undefined || (Number.isInteger(t.count) && t.count >= 0 && t.count <= (t.target ?? 1))) &&
      (t.steps === undefined || (t.id === originId && Number.isInteger(t.steps) && t.steps >= 0 && t.steps <= 4)) &&
      Number.isSafeInteger(t.doneUntil) && t.doneUntil >= 0) &&
    value.filter(isCustom).length <= taskLimit &&
    new Set(value.map(t => t.id)).size === value.length;
}

export const validators: Record<string, (value: unknown) => boolean> = Object.fromEntries(
  REGIONS.map(({ code }) => ['tasks.' + code, validTasks]),
);
