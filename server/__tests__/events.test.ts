import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEventHandler, parseBulletins } from '../events';
import { day, eventStatus, expiresAt } from '../../shared/events';
import { deadline, markEvent, reviewed, timeline, validFeed, validSaved } from '../../src/events/catalog';

const now = Date.parse('2026-12-19T13:00Z');
const url = (id: number) => '[url=https://www.naeu.playblackdesert.com/News/Detail?groupContentNo=' + id + ' style=button]';
const opening = url(5119) + 'Events[/url][hr][/hr]';
const closing = (id: number) => url(id) + '[h3]Learn More![/h3][/url]';
const body = opening + '[h1]Holiday Spirit in Velia![/h1][list][*] ' +
  'Dec 17, 2026 (Thu) after maintenance - Dec 31, 2026 (Thu) before maintenance[/list]' +
  '[h2]Weekly quest[/h2] Dec 17, 2026 (Thu) after maintenance - Dec 30, 2026 (Wed) 23:59 (UTC)' +
  closing(10986) + '[hr][/hr][h1]Welcome rewards[/h1] Dec 18, 2026 (Fri) 00:00 (UTC) - Jul 1, 2027 (Thu) 23:59 (UTC)' + closing(10979);
const post = { appid: 582660, date: (now - day * 2) / 1000, feed_type: 1, feedname: 'steam_community_announcements', contents: body };
function sample(...newsitems: unknown[]) { return { appnews: { appid: 582660, newsitems } }; }

test('roundups yield individual official events without extracting nested quest deadlines or duplicating old editions', () => {
  const events = parseBulletins(sample(post, { ...post, date: post.date - 1, contents: body.replace('Dec 31', 'Dec 29') }), now)!.events;
  assert.deepEqual(events.map(e => e.id), [10986, 10979]);
  assert.equal(events[0].end, Date.UTC(2026, 11, 31));
  assert.equal(events[0].beforeMaintenance, true);
  assert.equal(events[1].end, Date.UTC(2027, 6, 1, 23, 59));
  assert.equal(eventStatus(events[1], Date.UTC(2026, 11, 17)), 'upcoming');
  assert.equal(eventStatus(events[0], Date.UTC(2026, 11, 31, 8)), 'maintenance');
  assert.equal(eventStatus(events[0], Date.UTC(2027, 0, 1)), 'ended');
});

test('wrong publisher, malformed data, embedded markup and off-site links cannot produce a listing', () => {
  for (const bad of [null, { appnews: { newsitems: [post] } }, sample(null), sample({ ...post, appid: 1 }),
    sample({ ...post, feedname: 'fan_news' }), sample({ ...post, feed_type: 2 }), sample({ ...post, date: now }),
    ...[body.replace(opening, ''), body.replaceAll('naeu.playblackdesert.com', 'naeu.playblackdesert.com.example'),
      opening + 'Fake <a> Dec 1, 2026 10:00 - Dec 30, 2026 10:00 (UTC)' + closing(19),
      opening + 'Fake Dec 41, 2026 10:00 - Jan 3, 2027 10:00 (UTC)' + closing(21),
    ].map(contents => sample({ ...post, contents })),
  ]) assert.equal(parseBulletins(bad, now), undefined);
  assert.equal(validFeed({ ...post, events: [{}] }), false);
});

test('NA and EU share publisher fetches, failed refreshes preserve source dates, and unsupported regions never use that feed', async () => {
  let calls = 0;
  let clock = now;
  const handler = createEventHandler(async () => {
    if (++calls === 1) return sample(post);
    throw new Error('offline');
  }, () => clock);
  const read = (region: string) => handler(new URLSearchParams('region=' + region));
  assert.equal((await read('eu&region=na')).status, 400);
  assert.equal((await read('other')).status, 400);
  assert.deepEqual((await read('console_na')).body, { region: 'console_na', supported: false });
  assert.equal(calls, 0);
  const response = await read('eu');
  assert.ok('news' in response.body && validFeed(response.body.news));
  const first = response.body.news;
  await read('na');
  assert.equal(calls, 1);
  clock += day;
  const cached = await read('eu');
  assert.ok('news' in cached.body);
  assert.deepEqual(cached.body.news, { ...first, fallback: true });
  assert.equal(calls, 2);
  clock += day * 7;
  assert.deepEqual((await read('na')).body, { region: 'na', supported: true, news: null });
});

test('offline deadlines keep the full 23:59 minute and end Twitch Drops exactly at noon UTC', () => {
  for (const [id, end] of [[10862, Date.UTC(2027,0,1)], [10985, Date.UTC(2027,0,1,12)], [10980, Date.UTC(2027,0,21)]]) {
    const event = reviewed.find(e => e.id === id)!;
    assert.equal(expiresAt(event), end);
    assert.equal(eventStatus(event, end - 1), 'live');
    assert.equal(eventStatus(event, end), 'ended');
    const before = timeline(null, end - 1).find(e => e.id === id)!;
    assert.match(deadline(before), id === 10985 ? /12:00 UTC/ : /23:59 UTC/);
    assert.equal(timeline(null, end).find(e => e.id === id)?.status, 'ended');
  }
});

test('tracking and hiding are mutually exclusive and reversible', () => {
  const start = { tracked: [10985], hidden: [10986] };
  assert.ok(validSaved(start));
  const state = markEvent(start, 10985, 'hidden');
  assert.deepEqual(state, { tracked: [], hidden: [10985, 10986] });
  assert.deepEqual(markEvent(state, 10985, 'tracked'), start);
  assert.equal(validSaved({ ...start, hidden: [10985] }), false);
  assert.equal(validSaved({ ...start, tracked: ['1'] }), false);
});

test('only newer publisher notices can revise a reviewed deadline', () => {
  const original = reviewed.find(e => e.id === 10986)!;
  const event = { ...original, end: original.end + day, announcedAt: now - 2 * day };
  const news = { publishedAt: now, fetchedAt: now, fallback: false, events: [event] };
  const deadlineAt = () => timeline(news, now).find(e => e.id === event.id)!.end;
  assert.equal(deadlineAt(), original.end);
  event.announcedAt = now;
  assert.equal(deadlineAt(), event.end);
  event.announcedAt = now + 1;
  assert.equal(validFeed(news), false);
  assert.equal(validFeed({ ...news, publishedAt: Number.MAX_SAFE_INTEGER, fetchedAt: Number.MAX_SAFE_INTEGER }), false);
});

test('the publisher request works with Worker redirect modes and ignores redirected or oversized responses', async t => {
  let response = new Response(JSON.stringify(sample(post)));
  t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
    if (new URL(url).hostname !== 'api.steampowered.com' || init?.redirect !== 'manual') {
      throw new Error('Unsupported or unpinned feed request');
    }
    return response;
  });
  const read = async () => (await createEventHandler(undefined, () => now)(new URLSearchParams('region=eu'))).body;
  const first = await read();
  assert.ok('news' in first && validFeed(first.news));
  for (response of [
    new Response(JSON.stringify(sample(post)), { status: 302 }),
    new Response(JSON.stringify(sample(post)) + ' '.repeat(1_000_000)),
  ]) {
    assert.deepEqual(await read(), { region: 'eu', supported: true, news: null });
  }
});
