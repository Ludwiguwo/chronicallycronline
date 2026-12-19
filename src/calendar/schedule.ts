import type { RegionCode } from '../../shared/types';
import { bosses, timetables } from './timetables';

export type Period = 'daily' | 'weekly';
const minute = 60_000;
const hour = 60 * minute;
export const day = 24 * hour;
const week = 7 * day;
const pad = (n: number) => String(n).padStart(2, '0');

export function countdown(msRemaining: number) {
  const seconds = Math.max(0, Math.ceil(msRemaining / 1000));
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
    .map(pad).join(':');
}

export function timeLeft(msRemaining: number) {
  const minutes = Math.ceil(msRemaining / minute);
  if (msRemaining < day) return countdown(msRemaining);
  return Math.floor(minutes / 1440) + 'd ' + Math.floor(minutes / 60) % 24 + 'h ' + minutes % 60 + 'm';
}

// Checklist boundaries use fixed server offsets, independent of DST and boss times.
export const resetOffset: Record<RegionCode, number> = {
  eu: 0, na: 0, console_eu: 0, console_na: 0, kr: 9, ru: 3, sa: -3, sea: 8, th: 8,
};

export function nextReset(period: Period, nowMs: number, region: RegionCode = 'eu', sunday = false) {
  const offset = resetOffset[region] * hour - (period === 'weekly' && sunday ? 3 * day : 0);
  // 1970-01-01 was a Thursday, so epoch weeks start on quest reset day.
  const length = period === 'daily' ? day : week;
  return (Math.floor((nowMs + offset) / length) + 1) * length - offset;
}

export function gameClock(nowMs: number) {
  const cycle = 4 * hour;
  // 07:00 at 00:20 UTC. Day takes 200 minutes and night 40.
  const elapsed = ((nowMs - 20 * minute) % cycle + cycle) % cycle;
  const night = elapsed >= 200 * minute;
  const inGameMinutes = Math.floor(night
    ? 22 * 60 + (elapsed - 200 * minute) * 9 * 60 / (40 * minute)
    : 7 * 60 + elapsed * 15 * 60 / (200 * minute));
  return {
    time: pad(Math.floor(inGameMinutes / 60) % 24) + ':' + pad(inGameMinutes % 60),
    night,
    changeAt: nowMs - elapsed + (night ? cycle : 200 * minute),
  };
}

export const gift = 'Holiday Gift Box';
// The two maintenance hours are estimates. See SOURCES.md.
export const holidayStart = Date.parse('2026-12-17T13:00Z');
export const holidayEnd = Date.parse('2026-12-31T09:00Z');
export const cakeEnd = Date.parse('2026-12-31T00:00Z');
export const holidaySource = 'https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10986';

// UTC wall times, repeated daily inside a half-open event window. Do not
// derive the viewer's date from either the server date or the notice date.
export const timedEvents: {
  name: string; start: number; end: number; source: string;
  times: Partial<Record<RegionCode, string[]>>;
}[] = [{
  name: gift, start: holidayStart, end: holidayEnd, source: holidaySource,
  // Pacific remains PST throughout. 21:45 PT crosses into the next UTC day.
  times: { eu: ['07:30', '16:30', '21:30'], na: ['05:45', '16:30', '23:30'] },
}];

export interface Spawn {
  at: number;
  names: string[];
}

// Treat the nominal date as UTC, then convert the timetable's wall time to an
// instant using that date's server offset. On a repeated hour take the earlier
// instant, and on a skipped hour advance by the gap. These zones have whole-hour
// offsets and none lies farther than 12 hours from UTC.
function toInstant(formatter: Intl.DateTimeFormat, wall: number) {
  function offsetAt(instant: number) {
    const localHour = Number(formatter.format(instant));
    return ((localHour - new Date(instant).getUTCHours() + 36) % 24 - 12) * hour;
  }
  const first = wall - offsetAt(wall - day);
  const adjusted = wall - offsetAt(first);
  return adjusted < first && adjusted !== wall - offsetAt(adjusted) ? first : adjusted;
}

const cache = new Map<string, Spawn[]>();

function timetable(region: RegionCode, start: number) {
  const key = region + start;
  const saved = cache.get(key);
  if (saved) return saved;
  const { zone, slots, utcRawr } = timetables[region];
  const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });
  const grouped = new Map<number, string[]>();
  function add(at: number, names: string[]) {
    grouped.set(at, [...grouped.get(at) ?? [], ...names]);
  }
  // Cover a rolling seven days from any point today plus both zone boundaries.
  for (let date = start - 2 * day; date <= start + 9 * day; date += day) {
    const weekday = (new Date(date).getUTCDay() + 6) % 7;
    for (const [time, schedule] of Object.entries(slots)) {
      const row = schedule.split(' ')[weekday];
      if (row === '-') continue;
      const [h, m] = time.split(':').map(Number);
      add(toInstant(clock, date + h * hour + m * minute), [...row].map(code => bosses[code]));
    }
    for (const event of timedEvents) {
      for (const time of event.times[region] ?? []) {
        const [h, m] = time.split(':').map(Number);
        const at = date + h * hour + m * minute;
        if (at >= event.start && at < event.end) add(at, [event.name]);
      }
    }
    if (utcRawr !== undefined) add(date + utcRawr * hour, [bosses.R]);
  }
  const events = Array.from(grouped, ([at, names]) => ({ at, names })).sort((a, b) => a.at - b.at);
  if (cache.size > 20) cache.clear();
  cache.set(key, events);
  return events;
}

export function upcomingBosses(region: RegionCode, nowMs: number, limit = 3) {
  return timetable(region, Math.floor(nowMs / day) * day)
    .filter(({ at }) => at > nowMs && at <= nowMs + week)
    .slice(0, limit);
}

// A date key is midnight UTC on the *displayed* civil date. Only these keys
// use fixed 24-hour increments. Actual spawn instants retain their offsets.
export function calendarClock(timeZone: string) {
  const format = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone });
  const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone });
  return {
    dateKey: (at: number) => Date.parse(calendar.format(at) + 'T00:00Z'),
    date: format({ weekday: 'short', day: 'numeric', month: 'short' }),
    time: format({ hour: '2-digit', minute: '2-digit' }),
    exact: format({ weekday: 'short', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZoneName: 'shortOffset' }),
  };
}

export function calendarWeek(region: RegionCode, active: number, clock: ReturnType<typeof calendarClock>) {
  const start = active - ((new Date(active).getUTCDay() + 6) % 7) * day;
  const dates = Array.from({ length: 7 }, (_, i) => start + i * day);
  const slots = timetable(region, start).map(event => ({
    ...event, date: clock.dateKey(event.at), time: clock.time.format(event.at),
  })).filter(event => dates.includes(event.date));
  return { dates, slots };
}
