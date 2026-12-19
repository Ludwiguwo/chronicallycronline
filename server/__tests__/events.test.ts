import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createEventHandler, parseBulletins } from '../events';
import { reviewNotice, reviewRoundup } from '../../scripts/review-event-tasks';
import { eventCandidates } from '../../src/calendar/checklist';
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

test('review keeps the weekly sub-period and flags incomplete or missing summaries without changing event deadlines', () => {
  const reports = reviewRoundup(sample(post, { ...post, date: post.date - 1, contents: body.replace('Dec 30', 'Dec 29') }), now);
  const cake = reports.find(row => row.existing.includes('cake'))!;
  assert.ok(cake.signals.some(s => s.period === 'weekly'));
  assert.deepEqual(cake.windows.map(w => w.split(' - ')[1]), ['Dec 31, 2026 (Thu) before maintenance', 'Dec 30, 2026 (Wed) 23:59 (UTC)']);
  const grim = reports.find(row => row.existing.includes('grim'))!;
  assert.match(grim.source, /groupContentNo=10982$/);
  assert.ok(grim.review.some(note => note.includes('Missing from Steam')));
  assert.ok(grim.review.some(note => note.includes('No separate quest window')));
  assert.throws(() => reviewRoundup(sample({ ...post, feedname: 'fan_news' }), now));
});

test('manual notice review separates cadence evidence from dates and flags bad or missing quest windows', () => {
  const outer = 'Dec 17, 2026 after maintenance - Jan 14, 2027 before maintenance';
  const inner = 'Dec 18, 2026 00:00 (UTC) - Jan 13, 2027 23:59 (UTC)';
  const summary = reviewNotice(10982, outer + '\nTrial quests');
  assert.deepEqual(summary.signals, []);
  const claim = reviewNotice(10982, outer + '\nObtainable period: ' + inner + '\nFrom Daily Challenge');
  assert.deepEqual(claim.signals.map(s => s.period), ['daily']);
  assert.deepEqual(claim.windows, [outer, inner]);
  const mixed = reviewNotice(123, 'Claim once per day, then turn in once per week. Jan 4, 2027 - Jan 7, 2027');
  assert.deepEqual(mixed.signals.map(s => s.period), ['daily', 'weekly']);
  assert.deepEqual(mixed.windows, []);
  assert.ok(mixed.review.some(note => note.includes('No separate quest window')));
  const ambiguous = reviewNotice(123, outer + '\n[Daily] Gather and [Weekly] Fish\n' + inner.replace('Jan 13', 'Jan 33'));
  assert.deepEqual(ambiguous.signals.map(s => s.period), ['daily', 'weekly']);
  assert.equal(ambiguous.windows.length, 1);
  assert.ok(ambiguous.review.some(note => note.includes('Invalid date')));
  assert.ok(ambiguous.review.some(note => note.includes('No separate quest window')));
  assert.throws(() => reviewNotice(0, inner));
});

const trial = opening + '[h1]Winter gathering[/h1]' +
  'Dec 17, 2026 after maintenance - Jan 14, 2027 before maintenance' +
  '[h2]Daily Challenge[/h2]Dec 18, 2026 00:00 (UTC) - Dec 23, 2026 23:59 (UTC)' +
  '[h2]Weekly quest[/h2]Dec 19, 2026 14:00 (UTC) - Jan 1, 2027 12:00 (UTC)' + closing(11234);

function feedFor(contents: string) {
  return { ...parseBulletins(sample({ ...post, contents }), now)!, fetchedAt: now, fallback: false };
}

test('live clues use nested dates, the correct publisher ID, and the newest edition only', () => {
  const news = feedFor(trial);
  assert.ok(validFeed(news));
  assert.deepEqual(news.candidates?.map(c => [c.id, c.period, c.start, c.end, c.announcedAt]), [
    [11234, 'daily', Date.UTC(2026, 11, 18), Date.UTC(2026, 11, 23, 23, 59), post.date * 1000],
    [11234, 'weekly', Date.UTC(2026, 11, 19, 14), Date.UTC(2027, 0, 1, 12), post.date * 1000],
  ]);
  assert.equal(news.events[0].end, Date.UTC(2027, 0, 14));
  assert.equal(news.candidates?.[0].title, 'Winter gathering');
  const later = { ...post, date: post.date + 1, contents: trial.replace('Daily Challenge', 'Rewards') };
  for (const posts of [[later, { ...post, contents: trial }], [{ ...post, contents: trial }, later]]) {
    assert.deepEqual(parseBulletins(sample(...posts), now)!.candidates?.map(c => c.period), ['weekly']);
  }
  assert.equal(eventCandidates(feedFor(body), 'eu', now).candidates.length, 0);
});

test('generic dates, competing cadences, invalid windows and links cannot introduce live tasks', () => {
  for (const contents of [
    trial.replace('Daily Challenge', 'Daily rewards'),
    trial.replace('Daily Challenge', 'Daily and weekly quests'),
    trial.replace('Daily Challenge', '[url=https://example.com]Daily Challenge[/url]'),
    trial.replace('Daily Challenge', 'Weekly Quest'),
    trial.replace('Dec 23', 'Dec 32'), trial.replace('Dec 18', 'Dec 10'),
    trial.replace('Dec 23, 2026', 'Jan 23, 2027'),
  ]) assert.ok(!feedFor(contents).candidates?.some(c => c.period === 'daily'));

  const news = feedFor(trial);
  const clue = news.candidates![0];
  for (const bad of [null, { ...clue, title: '<i>quest</i>' }, { ...clue, title: '[url]text[/url]' },
    { ...clue, title: 'https://example.com' }, { ...clue, url: 'https://example.com' },
    { ...clue, period: 'once' }, { ...clue, id: 2 }, { ...clue, announcedAt: undefined },
    { ...clue, announcedAt: now + day }, { ...clue, start: clue.end },
  ]) assert.equal(validFeed({ ...news, candidates: [bad] }), false);
  assert.equal(validFeed({ ...news, candidates: [clue, clue] }), false);
  assert.equal(validFeed({ ...news, candidates: Array(26).fill(clue) }), false);
  assert.ok(validFeed({ ...news, candidates: undefined }));
});

test('candidate availability follows region, start, final minute, cache age and original fetch time', () => {
  const news = feedFor(trial);
  const status = (at: number) => eventCandidates(news, 'na', at);
  assert.equal(status(now).candidatesStale, false);
  assert.equal(status(now).candidatesFetchedAt, now);
  assert.deepEqual(status(now).candidates.map(c => c.period), ['daily']);
  assert.equal(status(now + 30 * 60_000).candidatesStale, true);
  assert.equal(status(now + 3_600_000).candidates.length, 2);
  assert.equal(eventCandidates(news, 'console_na', now).candidates.length, 0);
  assert.equal(eventCandidates(news, 'sa', now).candidates.length, 0);
  assert.equal(eventCandidates(null, 'na', now).candidates.length, 0);
  assert.equal(status(now - 1).candidates.length, 0);
  news.fallback = true;
  assert.equal(eventCandidates(news, 'eu', now).candidatesStale, true);
  const dailyEnd = Date.UTC(2026, 11, 24);
  assert.equal(status(dailyEnd - 1).candidates.length, 2);
  assert.deepEqual(status(dailyEnd).candidates.map(c => c.period), ['weekly']);
  assert.equal(status(now + 7 * day).candidates.length, 0);
  news.fetchedAt = Date.UTC(2027, 0, 1);
  assert.equal(status(news.fetchedAt + 12 * 3_600_000 - 1).candidates.length, 1);
  assert.equal(status(news.fetchedAt + 12 * 3_600_000).candidates.length, 0);
});

test('expired nested quests free up slots before limiting the response, even if the banner is still current', () => {
  const section = (id: number, last: number) => '[h1]Gathering[/h1]' +
    'Dec 17, 2026 after maintenance - Jan 14, 2027 before maintenance' +
    '[h2]Daily quest[/h2]Dec 18, 2026 00:00 (UTC) - Dec ' + last + ', 2026 23:59 (UTC)' + closing(id);
  const old = Array.from({ length: 25 }, (_, i) => section(47010 + i, 18)).join('');
  const news = feedFor(opening + old + section(48000, 19));
  assert.equal(news.events.length, 26);
  assert.deepEqual(news.candidates?.map(c => c.id), [48000]);
});

test('both healthy and fallback cache hits age out a quest at midnight without losing its parent', async () => {
  const end = Date.UTC(2026, 11, 24);
  for (const fallback of [false, true]) {
    let clock = end - 60_000 - (fallback ? 30 * 60_000 : 0);
    let calls = 0;
    const handler = createEventHandler(async () => ++calls === 1 ? sample({ ...post, contents: trial }) : undefined, () => clock);
    const read = async () => {
      const { body } = await handler(new URLSearchParams('region=na'));
      assert.ok('news' in body && validFeed(body.news));
      return body.news;
    };
    const first = await read();
    clock = end - 1;
    const before = await read();
    assert.equal(before.fallback, fallback);
    assert.deepEqual(before.candidates?.map(c => c.period), ['daily', 'weekly']);
    clock = end;
    const after = await read();
    assert.equal(after.fetchedAt, first.fetchedAt);
    assert.deepEqual(after.candidates?.map(c => c.period), ['weekly']);
    assert.deepEqual(after.events, before.events);
    assert.equal(calls, fallback ? 2 : 1);
  }
});

test('only explicit quest titles can supply a standalone deadline, and named subquests keep their names', () => {
  const banner = (title: string) => opening + '[h1]' + title + '[/h1]' +
    'Dec 17, 2026 after maintenance - Jan 14, 2027 before maintenance' + closing(12001);
  assert.equal(feedFor(banner('Winter gathering daily quest')).candidates?.[0].period, 'daily');
  assert.equal(feedFor(banner('Weekly Quest / Hunt a wolf')).candidates?.[0].period, 'weekly');
  for (const title of ['Daily rewards', 'Special pass weekly', 'Daily and weekly quests', 'Winter gathering']) {
    assert.equal(feedFor(banner(title)).candidates, undefined);
  }
  const named = feedFor(trial.replace('Daily Challenge', 'Daily quest / Gather hides'));
  assert.equal(named.candidates?.[0].title, 'Daily quest / Gather hides');
  assert.equal(named.candidates?.[1].title, 'Winter gathering');
});

test('undated quest clues surface the parent notice without a cadence or duplicate verified task', () => {
  const section = '[h1][Agent Awakening] Grim Reaper\'s Trial[/h1]' +
    'Dec 17, 2026 after maintenance - Dec 22, 2026 23:59 (UTC)' +
    '[table][tr][td][b]Guaranteed[/b]\nGrim Reaper\'s Trial quests[/td][/tr][/table]';
  const notice = (id: number) => feedFor(opening + section + closing(id));
  const unknown = notice(12022);
  assert.ok(validFeed(unknown));
  const clue = unknown.candidates![0];
  assert.deepEqual(clue, { ...unknown.events[0], period: 'unknown' });
  assert.deepEqual(eventCandidates(unknown, 'eu', now).candidates, [clue]);
  unknown.fallback = true;
  const end = Date.UTC(2026, 11, 23);
  assert.deepEqual(eventCandidates(unknown, 'na', end - 1).candidates, [clue]);
  assert.deepEqual(eventCandidates(unknown, 'na', end).candidates, []);
  assert.deepEqual(eventCandidates(unknown, 'console_eu', now).candidates, []);
  assert.deepEqual(eventCandidates(notice(10982), 'eu', now).candidates, []);
  assert.equal(validFeed({ ...unknown, candidates: [{ ...clue, end: end - day }] }), false);
  assert.equal(validFeed({ ...unknown, candidates: [{ ...clue, title: 'Unconfirmed' }] }), false);
  assert.equal(validFeed({ ...unknown, candidates: [clue, { ...clue, period: 'weekly' }] }), false);
});

test('generic rewards, links, one-time tasks and invalid nested periods cannot manufacture quest clues', () => {
  const summary = (hint: string) => feedFor(opening + '[h1]Winter festival[/h1]' +
    'Dec 17, 2026 after maintenance - Jan 14, 2027 before maintenance\n' + hint + closing(12023));
  for (const hint of ['A new daily reward', 'Claim the item in Challenge (Y)', 'A one-time quest',
    '[url=https://example.com]Quests[/url]', 'Reroll the questline', 'Purchase the winter pass',
    '[h2]Daily quest[/h2]Dec 77, 2026 00:00 (UTC) - Jan 1, 2027 23:59 (UTC)']) {
    assert.equal(summary(hint).candidates, undefined);
  }
  assert.equal(summary('Complete the missions for festival seals').candidates?.[0].period, 'unknown');
});
