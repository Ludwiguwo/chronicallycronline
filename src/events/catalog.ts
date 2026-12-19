import { candidateLimit, checkedAt, day, eventStatus, expiresAt, validCandidate, validEvent, type EventFeed, type GameEvent } from '../../shared/events';

type Details = GameEvent & { reward: string; eligibility: string; art: boolean };
function feature(id: number, title: string, start: string, end: string, reward: string, eligibility: string, art = true): Details {
  return {
    id, title, start: Date.parse(start), end: Date.parse(end), reward, eligibility, art,
    afterMaintenance: !start.includes('T'), beforeMaintenance: !end.includes('T'),
  };
}

// A bare date denotes a maintenance window, never 00:00 as the actual deadline.
// These reviewed records add the reward, eligibility and non-Steam events.
export const reviewed = [
  feature(10929, 'Red Battlefield week', '2026-12-10', '2026-12-24',
    'Up to 600 Crons and gold bars', 'Complete the Red Battlefield quest chain'),
  feature(10986, 'Holiday Spirit in Velia', '2026-12-17', '2026-12-31',
    'Gift Box boss loot and winter gifts', 'Velia festivities'),
  feature(10981, 'Calpheon Ball Hot Time', '2026-12-17', '2026-12-31',
    '+300% Combat and Skill EXP, +100% drop rate', 'All adventurers'),
  feature(10862, 'December daily login rewards', '2026-12-01T00:00Z', '2026-12-31T23:59Z',
    "Shakatu's Seals, holiday cookies and more", 'Daily login'),
  feature(10985, 'Daily Twitch Drops', '2026-12-17T12:00Z', '2027-01-01T12:00Z',
    '200 Crons on weekdays, 300 on weekends', 'Linked Twitch account, watch 1 hour daily'),
  feature(10982, "Grim Reaper's Trial", '2026-12-17', '2027-01-14',
    'Exchange seals for Advice of Valks (+300) and more', 'Quests, combat, gathering or fishing'),
  feature(10983, 'Agent Awakening furniture', '2026-12-17', '2027-01-14',
    'Wraith Scythe furniture and a loot box', 'Finish the Agent Awakening questline'),
  feature(10980, 'Join Guild, Get Gift', '2026-12-18T00:00Z', '2027-01-20T23:59Z',
    '7-day Old Moon Pack and Blessing of Cron Stones (300 per login day for 7 days)', "New or returning, join a guild and log in on two days. Claim in Black Spirit's Safe."),
  feature(10928, 'Daily Special Pass', '2026-12-10', '2027-01-28',
    'Daily login rewards with optional paid extras', 'Reward claims, pass sales end Jan 14 before maintenance', false),
  feature(10979, 'Welcome rewards', '2026-12-18T00:00Z', '2027-07-01T23:59Z',
    'Pets, inventory slots and other login gifts', 'New or returning, level 7+'),
  feature(10984, 'Twilight of the End', '2026-12-17', '2027-07-23T23:59Z',
    '100 Condensed Twilight Echo I or 20,000 Crons', '395+ displayed AP without Blessing of the Morning'),
  feature(10897, 'Calpheon Ball watch party', '2026-12-12T05:30Z', '2026-12-16T12:00Z',
    'Timed Twitch rewards', 'Watch during the Calpheon Ball'),
];

export function validFeed(value: unknown): value is EventFeed {
  if (!value || typeof value !== 'object') return false;
  const feed = value as EventFeed;
  return Number.isSafeInteger(feed.publishedAt) && feed.publishedAt > 0 &&
    Number.isSafeInteger(feed.fetchedAt) && feed.fetchedAt >= feed.publishedAt && feed.fetchedAt < Date.UTC(2100, 0) &&
    typeof feed.fallback === 'boolean' && Array.isArray(feed.events) && feed.events.length > 0 &&
    feed.events.length <= 100 && feed.events.every(e => validEvent(e) && (e.announcedAt ?? 0) <= feed.publishedAt) &&
    (feed.candidates === undefined || (Array.isArray(feed.candidates) && feed.candidates.length <= candidateLimit &&
      feed.candidates.every((c, i, all) => validCandidate(c, feed.events.find(e => e.id === c?.id)) &&
        (c.period !== 'unknown' || !all.some((other, j) => i !== j && other?.id === c.id))) &&
      new Set(feed.candidates.map(c => c.id + c.period)).size === feed.candidates.length));
}

export function timeline(news: EventFeed | null, now: number) {
  const events = new Map<number, Details>(reviewed.map(e => [e.id, e]));
  for (const event of news?.events ?? []) {
    const saved = events.get(event.id);
    // Older bulletins must not undo the latest manual check of the publisher's dates.
    if (saved && (event.announcedAt ?? news?.publishedAt ?? 0) <= checkedAt) continue;
    events.set(event.id, {
      ...event, title: saved?.title ?? event.title, art: saved?.art ?? false,
      reward: saved?.reward ?? 'See the event notice for rewards',
      eligibility: saved?.eligibility ?? 'Check participation requirements',
    });
  }
  return [...events.values()].map(e => ({ ...e, status: eventStatus(e, now) }))
    .sort((a, b) => a.end - b.end || a.id - b.id);
}

export type Occurrence = ReturnType<typeof timeline>[number];

export type SavedEvents = { tracked: number[]; hidden: number[] };
export function validSaved(value: unknown): value is SavedEvents {
  if (!value || typeof value !== 'object') return false;
  const { tracked, hidden } = value as SavedEvents;
  if (!Array.isArray(tracked) || !Array.isArray(hidden) || tracked.length + hidden.length > 2_000) return false;
  const ids = [...tracked, ...hidden];
  return ids.every(id => Number.isSafeInteger(id) && id > 0 && id < 100_000_000) &&
    new Set(ids).size === ids.length;
}

export function markEvent(saved: SavedEvents, id: number, target: keyof SavedEvents): SavedEvents {
  const tracked = saved.tracked.filter(n => n !== id);
  const hidden = saved.hidden.filter(n => n !== id);
  if (!saved[target].includes(id)) (target === 'tracked' ? tracked : hidden).unshift(id);
  return { tracked, hidden };
}

const dayLabel = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
const utc = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' });

export function boundary(at: number, maintenance: boolean, start = false) {
  return dayLabel.format(at) + (maintenance
    ? (start ? ' after maintenance' : ' before maintenance')
    : ' at ' + utc.format(at) + ' UTC');
}

export function deadline(event: Occurrence) {
  return event.status === 'upcoming'
    ? 'Starts ' + boundary(event.start, event.afterMaintenance, true)
    : (event.status === 'ended' ? 'Ended ' : 'Ends ') + boundary(event.end, event.beforeMaintenance);
}

export function timeLeft(e: Occurrence, now: number) {
  if (e.status === 'upcoming') return 'Upcoming';
  if (e.status === 'maintenance') return 'Check maintenance';
  if (e.status === 'ended') return 'Ended';
  const days = Math.floor(e.end / day) - Math.floor(now / day);
  if (days > 1) return 'Ends in ' + days + ' days';
  if (days === 1) return 'Ends tomorrow';
  const remaining = expiresAt(e) - now;
  if (remaining >= 3600000) return 'Ends in ' + Math.floor(remaining / 3600000) + 'h';
  return 'Ends in ' + Math.ceil(remaining / 60000) + ' min';
}
