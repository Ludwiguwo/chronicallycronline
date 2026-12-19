import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { nextReset, type Period } from './schedule';
import { isCustom, taskLimit, validTasks, type Task } from './validation';

const daily = (id: string, label: string): Task => ({ id, label, period: 'daily', doneUntil: 0 });
const weekly = (id: string, label: string, target = 1, sunday = false): Task =>
  ({ id, label, period: 'weekly', target, sunday, doneUntil: 0 });

const defaults = [
  daily('login', 'Collect login rewards'),
  daily('challenges', 'Claim daily challenges'),
  daily('imperial', 'Imperial delivery'),
  daily('workers', 'Feed workers'),
  weekly('garmoth', 'Garmoth rewards'),
  weekly('guild', 'Guild missions'),
];

const claims = [
  weekly('garmoth', 'Garmoth', 3),
  weekly('pig', 'Golden Pig King'),
  weekly('sangoon', 'Sangoon'),
  weekly('bulgasal', 'Bulgasal'),
  weekly('uturi', 'Uturi'),
];
const activities = [
  ...claims,
  weekly('edana', 'Throne of Edana'),
  weekly('donghae', 'Donghae', 5, true),
  weekly('hwanghae', 'Hwanghae', 5, true),
];

export const verifiedLimits = (region: RegionCode) => region === 'eu' || region === 'na';

// Old lists omitted removed defaults. Bring those back hidden. Keep the saved
// completion boundary, including the old all-or-nothing Garmoth checkbox.
export function calendarTasks(saved: Task[], region: RegionCode) {
  const available = verifiedLimits(region) ?
    [...activities, ...defaults.filter(t => t.id !== 'garmoth')] : defaults;
  return [...available.map(task => {
    const prior = saved.find(t => t.id === task.id);
    const hidden = prior ? prior.hidden : defaults.some(t => t.id === task.id);
    return { ...prior, ...task, doneUntil: prior?.doneUntil ?? 0, hidden };
  }), ...saved.filter(isCustom)];
}

function status(t: Task, region: RegionCode, nowMs: number) {
  const resetAt = nextReset(t.period, nowMs, region, t.sunday);
  const target = t.target ?? 1;
  const count = t.doneUntil === resetAt ? Math.min(t.count ?? target, target) : 0;
  const boss = verifiedLimits(region) ? claims.find(c => c.id === t.id)?.label : undefined;
  return { ...t, boss, resetAt, target, count, done: count === target };
}

export type TaskStatus = ReturnType<typeof status>;

export function taskStatus(tasks: Task[], region: RegionCode, nowMs: number) {
  return tasks.map(t => status(t, region, nowMs));
}

export function updateTask(t: Task, region: RegionCode, now: number, delta?: 1 | -1): Task {
  const current = status(t, region, now);
  const count = delta === undefined ? (current.done ? 0 : current.count + 1)
    : Math.max(0, Math.min(current.target, current.count + delta));
  return { ...t, count, doneUntil: count ? current.resetAt : 0 };
}

export function useChecklist(region: RegionCode, nowMs: number) {
  const [saved, setList] = useStored('tasks.' + region, defaults, validTasks);
  const list = calendarTasks(saved, region);
  const tasks = taskStatus(list, region, nowMs).filter(t => !t.hidden);
  function change(fn: (items: Task[]) => Task[]) {
    setList(prev => fn(calendarTasks(prev, region)));
  }
  function adjust(id: string, delta?: 1 | -1) {
    // Read the clock again at click time, even in a throttled tab.
    const now = Date.now();
    change(items => items.map(t => t.id === id ? updateTask(t, region, now, delta) : t));
  }
  function add(label: string, period: Period, target = 1, sunday = false) {
    const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
    change(items => [...items, { label: label.trim(), period, id, doneUntil: 0, target, sunday: sunday || undefined }]);
  }
  function hide(id: string, hidden: boolean) {
    change(items => items.map(t => t.id === id ? { ...t, hidden } : t));
  }
  function remove(id: string) {
    change(items => items.filter(t => t.id !== id));
  }
  function restore(task: Task, position: number) {
    change(items => items.some(t => t.id === task.id) ? items :
      [...items.slice(0, position), task, ...items.slice(position)]);
  }
  return {
    tasks, list, adjust, toggle: (id: string) => adjust(id), add, hide, remove, restore,
    full: list.filter(isCustom).length >= taskLimit,
  };
}

export type Checklist = ReturnType<typeof useChecklist>;
