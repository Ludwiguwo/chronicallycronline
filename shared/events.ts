import type { RegionCode } from './types.js';

const naeu = 'https://www.naeu.playblackdesert.com/en-US/News/';
const active = naeu + 'Notice?boardType=3';
const consoleBoard = 'https://blackdesert.pearlabyss.com/Console/en-US/News/Notice?_categoryNo=3';

export const eventBoard: Record<RegionCode, string> = {
  eu: active, na: active,
  console_eu: consoleBoard, console_na: consoleBoard,
  sea: 'https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice?_categoryNo=3',
  th: 'https://blackdesert.pearlabyss.com/Asia/th-TH/News/Notice?_categoryNo=3',
  kr: 'https://www.kr.playblackdesert.com/ko-KR/News/Notice?boardType=3',
  ru: 'https://www.ru.playblackdesert.com/ru-RU/News/Notice?boardType=3',
  sa: 'https://www.sa.playblackdesert.com/pt-BR/News/Notice?boardType=3',
};
export const eventDetail = (id: number) => naeu + 'Detail?countryType=en-US&groupContentNo=' + id;
export const supportedEvents = (region: RegionCode) => region === 'eu' || region === 'na';
export const checkedAt = Date.UTC(2026, 11, 19);
export const day = 86_400_000;

export interface GameEvent {
  id: number;
  title: string;
  start: number;
  end: number;
  // A maintenance timestamp encodes only the UTC date, never a forecast of the hour.
  afterMaintenance: boolean;
  beforeMaintenance: boolean;
  announcedAt?: number;
}
// Unknown pairs an undated quest mention with its parent notice for
// expiry only. Its timestamps never describe a quest or reset.
export type EventCandidate = GameEvent & { announcedAt: number; period: 'daily' | 'weekly' | 'unknown' };
export const candidateLimit = 25;
export interface EventFeed {
  candidates?: EventCandidate[];
  events: GameEvent[];
  publishedAt: number;
  fetchedAt: number;
  fallback: boolean;
}
export type EventStatus = 'live' | 'upcoming' | 'ended' | 'maintenance';

// "Through 23:59" includes that last minute. A precise noon cutoff does not.
export function expiresAt(e: GameEvent) {
  if (e.beforeMaintenance) return e.end + day;
  return e.end % day === day - 60_000 ? e.end + 60_000 : e.end;
}

export function eventStatus(e: GameEvent, now: number): EventStatus {
  if (now < e.start) return 'upcoming';
  if (now >= expiresAt(e)) return 'ended';
  if ((e.afterMaintenance && now < e.start + day) || (e.beforeMaintenance && now >= e.end)) return 'maintenance';
  return 'live';
}

export function validEvent(e: unknown): e is GameEvent {
  if (!e || typeof e !== 'object') return false;
  const row = e as GameEvent;
  return Number.isSafeInteger(row.id) && row.id > 0 && row.id < 100_000_000 &&
    typeof row.title === 'string' && row.title.trim().length > 0 && row.title.length <= 110 &&
    !/[<>\p{Cc}]/u.test(row.title) && Number.isSafeInteger(row.start) && Number.isSafeInteger(row.end) &&
    row.start >= Date.UTC(2020, 0) && row.end > row.start && row.end < Date.UTC(2100, 0) &&
    (row.announcedAt === undefined || (Number.isSafeInteger(row.announcedAt) &&
      row.announcedAt >= Date.UTC(2020, 0) && row.announcedAt < Date.UTC(2100, 0))) &&
    typeof row.beforeMaintenance === 'boolean' && typeof row.afterMaintenance === 'boolean' &&
    (!row.afterMaintenance || row.start % day === 0) && (!row.beforeMaintenance || row.end % day === 0);
}

const candidateFields = new Set(['id', 'title', 'start', 'end', 'afterMaintenance', 'beforeMaintenance', 'announcedAt', 'period']);

// A clue must belong to a real notice from the same bulletin.
export function validCandidate(value: unknown, parent: GameEvent | undefined): value is EventCandidate {
  if (!parent || !validEvent(value)) return false;
  const { period } = value as EventCandidate;
  if (period === 'unknown') {
    if (value.title !== parent.title || value.start !== parent.start || value.end !== parent.end ||
        value.beforeMaintenance !== parent.beforeMaintenance || value.afterMaintenance !== parent.afterMaintenance) return false;
  } else if (period !== 'daily' && period !== 'weekly') return false;
  return Object.keys(value).every(key => candidateFields.has(key)) && value.announcedAt !== undefined &&
    !/[[\]<>]|https?:|www\.|:\/\/|\p{Cf}/iu.test(value.title) && value.id === parent.id &&
    value.announcedAt === parent.announcedAt && value.start >= parent.start &&
    expiresAt(value) <= expiresAt(parent);
}
