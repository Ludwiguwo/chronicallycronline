import { day, eventStatus, type EventFeed } from '../../shared/events';
import { useEventFeed } from '../events/useEvents';
import type { RegionCode } from '../../shared/types';
import { useStored } from '../lib/storage';
import { byId, catalog, featured, garmothReminder, legacy, originId, personal } from './catalog';
import { nextReset, type Period } from './schedule';
import { isCustom, taskLimit, validTasks, type Task } from './validation';

const defaults: Task[] = [...personal, garmothReminder].map(({ id, label, period }) => ({ id, label, period, doneUntil: 0 }));

export const verifiedLimits = (region: RegionCode) => region === 'eu' || region === 'na';

// Old lists omitted removed defaults. Bring those back hidden. Keep the saved
// completion boundary, including the old all-or-nothing Garmoth checkbox.
export function calendarTasks(saved: Task[], region: RegionCode) {
  const available = verifiedLimits(region) ? catalog : [...personal, garmothReminder];
  const rows: Task[] = available.map(({ id, label, period, target, sunday }) => {
    const prior = saved.find(t => t.id === id);
    const hidden = prior ? prior.hidden : id === 'garmoth' || !featured.has(id);
    // A checked backup without an explicit count means all of the old target.
    const count = prior?.count ?? (id === 'crystals' && prior?.doneUntil && prior.target === 4 ? 4 : undefined);
    return { id, label, period, target, sunday, steps: prior?.steps, count, doneUntil: prior?.doneUntil ?? 0, hidden };
  });
  // Keep old quest history in backups, separate from the new token exchanges.
  return [...rows, ...saved.filter(t => legacy.has(t.id)).map(t => ({ ...t, hidden: true })), ...saved.filter(isCustom)];
}

function status(t: Task, region: RegionCode, nowMs: number) {
  const info = verifiedLimits(region) ? byId.get(t.id) : undefined;
  const offset = (info?.offsetMinutes ?? 0) * 60_000;
  const resetAt = t.period === 'once' ? info?.event?.end ?? 0 :
    Math.min(nextReset(t.period, nowMs - offset, region, t.sunday) + offset, info?.event?.end ?? Infinity);
  const target = t.target ?? 1;
  // One available checkbox per Thursday week. The series position survives
  // skipped weeks and the final quest never becomes available a second time.
  const steps = t.id === originId ? t.steps ?? 0 : undefined;
  const finished = steps === 4;
  const credited = nowMs < resetAt && t.doneUntil === resetAt && steps !== 0;
  const count = finished ? 1 : credited ? Math.min(t.count ?? target, target) : 0;
  const boss = info?.boss;
  const active = !legacy.has(t.id) && (!info?.event || nowMs >= info.event.start && nowMs < info.event.end);
  const step = steps === undefined ? undefined : ['I', 'II', 'III', 'IV'][steps - count];
  const label = step ? t.label + ' ' + step : t.label;
  return { ...t, label, info, boss, resetAt, target, count, steps, finished, done: count === target, active };
}

export type TaskStatus = ReturnType<typeof status>;

export function taskStatus(tasks: Task[], region: RegionCode, nowMs: number) {
  return tasks.map(t => status(t, region, nowMs));
}

export function updateTask(t: Task, region: RegionCode, now: number, delta?: 1 | -1): Task {
  const current = status(t, region, now);
  if (!current.active) return t;
  const count = delta === undefined ? (current.done ? 0 : current.count + 1)
    : Math.max(0, Math.min(current.target, current.count + delta));
  const steps = current.steps === undefined ? undefined : current.steps + count - current.count;
  return { ...t, count, steps, doneUntil: count ? current.resetAt : 0 };
}

// A published clue never becomes a stored task. Skip notices already
// covered by a reviewed task with the same cadence, even if it is hidden.
// Any verified task for that notice supersedes a generic quest mention.
const verifiedQuests = new Set(catalog.flatMap(task => {
  const id = task.event && task.source && new URL(task.source).searchParams.get('groupContentNo');
  return id ? [id + task.period, id + 'unknown'] : [];
}));

export function eventCandidates(news: EventFeed | null, region: RegionCode, now: number) {
  const age = news ? now - news.fetchedAt : Infinity;
  const feed = verifiedLimits(region) && age >= 0 && age < 7 * day ? news : null;
  const candidates = feed?.candidates?.filter(candidate =>
    !verifiedQuests.has(candidate.id + candidate.period) && eventStatus(candidate, now) === 'live' &&
    feed.events.some(parent => parent.id === candidate.id && eventStatus(parent, now) === 'live')) ?? [];
  return {
    candidates, candidatesFetchedAt: feed?.fetchedAt,
    candidatesStale: !!feed && (feed.fallback || age >= 30 * 60_000),
  };
}

export function useChecklist(region: RegionCode, nowMs: number, includeCandidates = false) {
  const { news } = useEventFeed(region, includeCandidates);
  const [saved, setList] = useStored('tasks.' + region, defaults, validTasks);
  const list = calendarTasks(saved, region);
  const available = taskStatus(list, region, nowMs).filter(t => t.active);
  const tasks = available.filter(t => !t.hidden);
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
    ...eventCandidates(news, region, nowMs),
    tasks, list, available, adjust, toggle: (id: string) => adjust(id), add, hide, remove, restore,
    full: list.filter(isCustom).length >= taskLimit,
  };
}

export type Checklist = ReturnType<typeof useChecklist>;
