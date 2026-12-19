import { day, supportedEvents, validEvent, type EventFeed, type GameEvent } from '../shared/events.js';
import { VALID_REGIONS, type RegionCode } from '../shared/types.js';

const feedUrl = 'https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid=582660&count=30';
const months = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' ');
const range = /([A-Za-z]{3,9}) (\d{1,2}), (\d{4}) (?:\(\w{3}\) )?(after maintenance|\d\d:\d\d)(?: \(UTC\))? [-–] ([A-Za-z]{3,9}) (\d{1,2}), (\d{4}) (?:\(\w{3}\) )?(before maintenance|\d\d:\d\d \(UTC\))/i;
const detail = /\[url=(https:\/\/www\.naeu\.playblackdesert\.com\/(?:en-US\/)?News\/Detail\?groupContentNo=(\d{1,8}))(?: style="?button"?)?\]/gi;

function instant(month: string, date: string, year: string, time: string) {
  const m = months.indexOf(month.slice(0, 3).toLowerCase());
  const [h, min] = time.includes(':') ? time.slice(0, 5).split(':').map(Number) : [0, 0];
  const result = Date.UTC(+year, m, +date, h, min);
  const check = new Date(result);
  return m >= 0 && h < 24 && min < 60 && check.getUTCMonth() === m && check.getUTCDate() === +date ? result : NaN;
}

// Only the first range in a banner followed by its own publisher detail button
// is an event. Nested quests have their own deadlines in the same section.
function fromSection(id: number, section: string): GameEvent | undefined {
  const text = section.replace(/\[img\][^[]*\[\/img\]/gi, '')
    .replace(/\[\/?(?:h[1-3]|b|i|u|center|list|hr|\*|color(?:=[^\]]*)?)\]/gi, ' ')
    .replace(/\s+/g, ' ').trim();
  const match = range.exec(text);
  if (!match || match.index > 145) return;
  const title = text.slice(0, match.index).trim().replace(/^\[[^\]]{1,35}\]\s*/, '');
  // Multi-round quests and passes have two equally prominent ranges. Use
  // the manually checked final deadline instead of picking an arbitrary one.
  if (/[[\]<>]|https?:|(?:round \d+|sale period|claim period)\s*:?$/i.test(title)) return;
  const result = {
    id, title,
    start: instant(match[1], match[2], match[3], match[4]),
    end: instant(match[5], match[6], match[7], match[8]),
    afterMaintenance: !match[4].includes(':'), beforeMaintenance: !match[8].includes(':'),
  };
  if (validEvent(result)) return result;
}

export function parseBulletins(data: unknown, now: number) {
  const feed = (data as { appnews?: { appid?: unknown; newsitems?: unknown } })?.appnews;
  if (feed?.appid !== 582660 || !Array.isArray(feed.newsitems)) return;
  let publishedAt = 0;
  const entries = new Map<number, { date: number; event: GameEvent }>();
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
      if (id === 5119 || (entries.get(id)?.date ?? 0) >= date) continue;
      const after = post.contents.slice(current.index! + current[0].length, current.index! + current[0].length + 100);
      if (!/^(?:\[h[1-3]\])?(?:\[b\])?Learn More/i.test(after)) continue;
      const section = post.contents.slice(links[i - 1].index, current.index);
      const event = fromSection(id, section.slice(section.indexOf('[/url]') + 6));
      if (!event || event.end < now - 14 * day || event.start > date + 90 * day) continue;
      entries.set(id, { date, event: { ...event, announcedAt: date } });
      publishedAt = Math.max(date, publishedAt);
    }
  }
  if (entries.size) return { publishedAt, events: Array.from(entries.values(), row => row.event).slice(0, 100) };
}

async function loadFeed() {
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
    const news = last && now - last.fetchedAt < 7 * day ? last : null;
    return { status: 200, body: { region, supported: true, news } };
  };
}

export const eventHandler = createEventHandler();
