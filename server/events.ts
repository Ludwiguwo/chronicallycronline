import { candidateLimit, day, expiresAt, supportedEvents, validCandidate, validEvent, type EventCandidate, type EventFeed, type GameEvent } from '../shared/events.js';
import { VALID_REGIONS, type RegionCode } from '../shared/types.js';

const feedUrl = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=582660&count=30';
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const range = /([A-Za-z]{3,9}) (\d{1,2}), (\d{4}) (?:\(\w{3}\) )?(after maintenance|\d\d:\d\d)(?: \(UTC\))? [-–] ([A-Za-z]{3,9}) (\d{1,2}), (\d{4}) (?:\(\w{3}\) )?(before maintenance|\d\d:\d\d \(UTC\))/gi;
const detail = /\[url=(https:\/\/www\.naeu\.playblackdesert\.com\/(?:en-US\/)?News\/Detail\?groupContentNo=(\d{1,8}))(?: style="?button"?)?\]/gi;

function instant(month: string, date: string, year: string, time: string) {
  const m = months.indexOf(month.slice(0, 3).toLowerCase());
  const [h, min] = time.includes(':') ? time.slice(0, 5).split(':').map(Number) : [0, 0];
  const result = Date.UTC(+year, m, +date, h, min);
  const check = new Date(result);
  return m >= 0 && h < 24 && min < 60 && check.getUTCMonth() === m && check.getUTCDate() === +date ? result : NaN;
}

// Keep sub-periods for the local Activities review. Invalid dates stay
// invalid so a later quest window cannot quietly replace a broken banner.
export function* noticePeriods(text: string) {
  for (const match of text.matchAll(range)) {
    yield {
      index: match.index, label: match[0],
      start: instant(match[1], match[2], match[3], match[4]),
      end: instant(match[5], match[6], match[7], match[8]),
      afterMaintenance: !match[4].includes(':'), beforeMaintenance: !match[8].includes(':'),
    };
  }
}

// Only a directly adjacent quest heading can qualify a nested range.
// Multiple windows for the same cadence require editorial review.
function questCandidates(event: GameEvent, section: string) {
  const text = section.replace(/\[img\][^[]*\[\/img\]/gi, '')
    .replace(/\[\/?(?:h[1-3]|hr)\]/gi, '\n')
    .replace(/\[\/?(?:b|i|u|center|list|\*|color(?:=[^\]]*)?)\]/gi, ' ')
    .replace(/[^\S\n]+/g, ' ');
  const ranges = [...noticePeriods(text)];
  const clues = new Map<string, EventCandidate | null>();
  // Use the outer dates only for a single explicitly named quest.
  // Otherwise the banner describes the promotion as a whole.
  for (let i = ranges.length === 1 ? 0 : 1; i < ranges.length; i++) {
    const { start, end, afterMaintenance, beforeMaintenance, index } = ranges[i];
    const previous = ranges[i - 1];
    const heading = previous
      ? text.slice(previous.index + previous.label.length, index).trim().split('\n').at(-1) ?? ''
      : event.title;
    if (!previous && !/\b(?:daily|weekly) (?:event )?(?:quests?|challenges?|missions?)\b/i.test(heading)) continue;
    if (heading.length > 110 || /[<>]|https?:|\[(?!event\]|daily\]|weekly\])/i.test(heading) ||
        !/\b(?:quests?|missions?|challenges?)\b/i.test(heading)) continue;
    const daily = /\b(?:daily|(?:every|each|per|once a) day)\b/i.test(heading);
    const weekly = /\b(?:weekly|(?:every|each|per|once a) week)\b/i.test(heading);
    if (daily === weekly) continue;
    const name = heading.replace(/\[(?:daily|weekly|event)\]/gi, '').trim();
    const title = /^(?:(?:daily|weekly) )?(?:event )?(?:quests?|challenges?|missions?)\W*$/i.test(name)
      ? event.title : name;
    const clue = { ...event, title, start, end, afterMaintenance, beforeMaintenance, period: daily ? 'daily' : 'weekly' };
    clues.set(clue.period, !clues.has(clue.period) && validCandidate(clue, event) ? clue : null);
  }
  // The publisher can mention trial quests without naming any frequency
  // (as with Grim Reaper's Trial). Only expose the notice, once. Never
  // revive an expired, ambiguous or malformed nested quest as an undated one.
  if (!clues.size && ranges.length === 1 && mentionsQuest(text)) {
    const notice = { ...event, period: 'unknown' };
    if (validCandidate(notice, event)) return [notice];
  }
  return [...clues.values()].filter((clue): clue is EventCandidate => !!clue);
}

function mentionsQuest(text: string) {
  return text.split('\n').some(line => {
    if (/[<>]|https?:|\[\/?url\b|\bone[- ]time\b|\bonce (?:only|per family)\b/i.test(line)) return false;
    const words = line.replace(/\[[^\]]{0,120}\]/g, ' ');
    return /\b(?:quests?|missions?)\b/i.test(words) &&
      !(/\bdaily\b/i.test(words) && /\bweekly\b/i.test(words));
  });
}

// Only the first range in a banner followed by its own publisher detail button
// is an event. Nested quests have their own deadlines in the same section.
function fromSection(id: number, section: string): GameEvent | undefined {
  const text = section.replace(/\[img\][^[]*\[\/img\]/gi, '')
    .replace(/\[\/?(?:h[1-3]|b|i|u|center|list|hr|\*|color(?:=[^\]]*)?)\]/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const match = noticePeriods(text).next().value;
  if (!match || match.index > 145) return;
  const title = text.slice(0, match.index).trim().replace(/^\[[^\]]{1,35}\]\s*/, '');
  // Multi-round quests and passes have two equally prominent ranges. Use
  // the manually checked final deadline instead of picking an arbitrary one.
  if (/[[\]<>]|https?:|(?:round \d+|sale period|claim period)\s*:?$/i.test(title)) return;
  const { start, end, afterMaintenance, beforeMaintenance } = match;
  const result = { id, title, start, end, afterMaintenance, beforeMaintenance };
  if (validEvent(result)) return result;
}

// Internal input for both parsers. Never send publisher markup to a client.
export function* publisherSections(data: unknown, now: number) {
  const feed = (data as { appnews?: { appid?: unknown; newsitems?: unknown } })?.appnews;
  if (feed?.appid !== 582660 || !Array.isArray(feed.newsitems)) return;
  for (const post of feed.newsitems.slice(0, 30)) {
    if (post?.appid !== 582660 || post.feedname !== 'steam_community_announcements' || post.feed_type !== 1 ||
        typeof post.contents !== 'string' || post.contents.length > 50_000 || !Number.isSafeInteger(post.date)) continue;
    const date = post.date * 1000;
    if (date > now || date < now - 60 * day) continue;
    const links = Array.from((post.contents as string).matchAll(detail));
    if (links.length < 2 || links[0][2] !== '5119') continue;
    for (let i = 1; i < links.length; i++) {
      const current = links[i];
      const id = Number(current[2]);
      if (!id || id === 5119) continue;
      const after = post.contents.slice(current.index! + current[0].length, current.index! + current[0].length + 100);
      if (!/^(?:\[h[1-3]\])?(?:\[b\])?Learn More/i.test(after)) continue;
      const section = (post.contents as string).slice(links[i - 1].index, current.index);
      const close = section.indexOf('[/url]');
      if (close >= 0) yield { id, date, section: section.slice(close + 6) };
    }
  }
}

export function parseBulletins(data: unknown, now: number) {
  let publishedAt = 0;
  const entries = new Map<number, { event: GameEvent; candidates: EventCandidate[] }>();
  for (const { id, date, section } of publisherSections(data, now)) {
    if ((entries.get(id)?.event.announcedAt ?? 0) >= date) continue;
    const event = fromSection(id, section);
    if (!event || event.end < now - 14 * day || event.start > date + 90 * day) continue;
    event.announcedAt = date;
    entries.set(id, { event, candidates: questCandidates(event, section) });
    publishedAt = Math.max(date, publishedAt);
  }
  if (!entries.size) return;
  const rows = [...entries.values()].slice(0, 100);
  const candidates = rows.flatMap(row => row.candidates).filter(c => expiresAt(c) > now)
    .sort((a, b) => Number(a.period === 'unknown') - Number(b.period === 'unknown') || a.start - b.start)
    .slice(0, candidateLimit);
  return { publishedAt, events: rows.map(row => row.event), ...(candidates.length ? { candidates } : {}) };
}

export async function loadFeed() {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6500);
  try {
    // Both runtimes expose redirects in manual mode. Reject them alongside
    // other non-2xx responses without leaving the pinned Steam endpoint.
    const response = await fetch(feedUrl, { signal: controller.signal, redirect: 'manual' });
    if (!response.ok || !response.body) return;
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let text = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
      if (text.length > 1_000_000) {
        await reader.cancel();
        return;
      }
    }
    return JSON.parse(text + decoder.decode()) as unknown;
  } finally { clearTimeout(timer); }
}

export function createEventHandler(load = loadFeed, clock = Date.now) {
  let last: EventFeed | undefined;
  let retryAt = 0;
  return async (query: URLSearchParams) => {
    const region = query.get('region') as RegionCode;
    if (!VALID_REGIONS.has(region) || query.getAll('region').length !== 1) {
      return { status: 400, body: { error: 'Invalid event region' } };
    }
    if (!supportedEvents(region)) return { status: 200, body: { region, supported: false } };
    const now = clock();
    if (now >= retryAt) {
      const parsed = await load().then(data => parseBulletins(data, now)).catch(() => undefined);
      if (parsed) {
        last = { ...parsed, fetchedAt: now, fallback: false };
        retryAt = now + 30 * 60_000;
      } else {
        if (last) last = { ...last, fallback: true };
        retryAt = now + 60_000;
      }
    }
    const cached = last && now - last.fetchedAt < 7 * day ? last : null;
    // The global event can outlive a quest even on a cache hit.
    const news = cached?.candidates ? { ...cached, candidates: cached.candidates.filter(c => expiresAt(c) > now) } : cached;
    return { status: 200, body: { region, supported: true, news } };
  };
}

export const eventHandler = createEventHandler();
