// Local review only. Never fetch linked pages or promote a date to a task.
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { loadFeed, noticePeriods, publisherSections } from '../server/events';
import { eventDetail, expiresAt, validEvent } from '../shared/events';
import { catalog } from '../src/calendar/catalog';
import { reviewed } from '../src/events/catalog';

export function reviewNotice(id: number, section: string, now = Date.now()) {
  if (!Number.isSafeInteger(id) || id < 1 || id > 99_999_999 || !section.trim()) throw new Error('Invalid notice');
  const text = section.replace(/\[img\][^[]*\[\/img\]/gi, '')
    .replace(/\[\/?(?:h[1-3]|t[rdh]|list|\*|table|hr)(?: [^\]]*)?\]/gi, '\n')
    .replace(/\[\/?(?:b|i|u|center|color(?:=[^\]]*)?)\]/gi, '')
    .replace(/[^\S\n]+/g, ' ');
  const cadence = /\b(daily|weekly|(?:each|every|(?:once )?per|once a) (?:day|week))\b/gi;
  const signals = text.split(/\n+/).flatMap(line => {
    // Surface short evidence even for ambiguous reward names. A word like
    // "daily" in a pass name is insufficient to establish a daily quest.
    return [...line.matchAll(cadence)].map(match => ({
      period: /week/i.test(match[0]) ? 'weekly' : 'daily',
      evidence: line.slice(Math.max(0, match.index - 50), match.index + 85).trim(),
    }));
  });
  const ranges = [...noticePeriods(text.replace(/\s+/g, ' '))];
  const windows = ranges.flatMap(range => {
    const event = { id, title: 'Review', ...range };
    return validEvent(event) ? [event] : [];
  });
  const review = [];
  if (!signals.length) review.push('Check the full notice for recurring quests or challenges omitted from the summary.');
  if (windows.length < ranges.length) review.push('Invalid date range.');
  if (windows.length < 2) review.push('No separate quest window confirmed. Check dates in the detail notice.');
  else review.push('Match each window to its objective and verify reset times and eligibility.');
  return {
    source: eventDetail(id),
    existing: catalog.filter(task => task.event && task.source &&
      new URL(task.source).searchParams.get('groupContentNo') === String(id)).map(task => task.id),
    signals, windows: windows.map(event => event.label),
    expired: windows.length > 0 && windows.length === ranges.length && windows.every(event => expiresAt(event) <= now),
    review,
  };
}

export function reviewRoundup(data: unknown, now: number) {
  const sections = new Map<number, { date: number; section: string }>();
  for (const { id, date, section } of publisherSections(data, now)) {
    if ((sections.get(id)?.date ?? 0) < date) sections.set(id, { date, section });
  }
  if (!sections.size) throw new Error('No current NA/EU Steam roundup found. Check the feed format and date.');
  // Include known notices absent from Steam. The roundup is a selection.
  const active = new Map(reviewed.filter(event => expiresAt(event) > now).map(event => [event.id, event.title]));
  const notices = new Set([...active.keys(), ...sections.keys()]);
  return [...notices].flatMap(id => {
    const item = sections.get(id);
    const report = reviewNotice(id, item?.section.trim() || active.get(id) || 'Missing summary', now);
    if (!item) report.review.unshift('Missing from Steam. Check the publisher notice.');
    if (!active.has(id) && report.expired) return [];
    return [{ ...report, published: item && new Date(item.date).toISOString() }];
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , mode, arg] = process.argv;
  if (mode === '--notice' && /^[1-9]\d{0,7}$/.test(arg)) {
    console.log(JSON.stringify(reviewNotice(Number(arg), readFileSync(0, 'utf8')), null, 2));
  } else if (!mode || (mode === '--steam' && arg)) {
    const data = mode ? JSON.parse(readFileSync(arg, 'utf8')) : await loadFeed();
    console.log(JSON.stringify(reviewRoundup(data, Date.now()), null, 2));
  } else throw new Error('Use no arguments, --steam file.json or --notice ID < notice.txt');
}
