import assert from 'node:assert/strict';
import test from 'node:test';
import { REGIONS } from '../../shared/types';
import { calendarClock, calendarWeek, day, gift, countdown, gameClock, nextReset, upcomingBosses } from '../../src/calendar/schedule';
import { calendarTasks, taskStatus, updateTask } from '../../src/calendar/checklist';
import { validTasks, validators, type Task } from '../../src/calendar/validation';

const time = Date.parse;

test('all regional weeks are sorted and contain only real grouped boss names', () => {
  const start = time('2026-12-17T13:42Z');
  for (const { code } of REGIONS) {
    const week = upcomingBosses(code, start, Infinity);
    assert.ok(week.length > 20);
    let last = start;
    for (const event of week) {
      assert.ok(event.at > last && event.at <= start + 7 * 86400000);
      assert.ok(event.names.length && event.names.every(Boolean));
      assert.ok(!event.names.includes('Black Shadow'));
      last = event.at;
    }
  }
});

test('EU week wraps to Monday, simultaneous spawns share a countdown, and console differs', () => {
  const now = time('2026-12-20T22:59Z');
  assert.deepEqual(upcomingBosses('eu', now, 1), [
    { at: time('2026-12-20T23:15Z'), names: ['Kutum', 'Uturi'] },
  ]);
  assert.deepEqual(upcomingBosses('console_eu', now, 1), [
    { at: time('2026-12-20T23:00Z'), names: ['Nouver', 'Sangoon'] },
  ]);
  assert.deepEqual(upcomingBosses('eu', time('2026-12-20T23:15Z'), 1)[0].names, ['Karanda', 'Sangoon']);
});

test('winter and summer wall times differ, UTC Rawr-Rawr remains fixed, overlapping spawns merge', () => {
  for (const [date, eu, na] of [['2026-12-14', '13', '20'], ['2026-07-13', '12', '19']]) {
    const today = time(date + 'T00:00Z');
    for (const [code, hour] of [['eu', eu], ['na', na]] as const) {
      const events = upcomingBosses(code, today, Infinity);
      assert.ok(events.some(e => e.names.includes('Garmoth') && e.at === time(date + 'T' + hour + ':00Z')));
      assert.equal(events.find(e => e.names.includes('Rawr-Rawr'))?.at,
        today + (code === 'eu' ? 17 : 24) * 3600000);
    }
  }
  assert.deepEqual(upcomingBosses('eu', time('2026-07-13T16:59Z'), 1)[0].names, ['Nouver', 'Golden Pig King', 'Rawr-Rawr']);
});

test('EU DST gap and fold do not lose or duplicate a scheduled spawn', () => {
  for (const [date, hour] of [['2026-03-29', '01'], ['2026-10-25', '00']]) {
    const midnight = time(date + 'T00:00Z');
    const slots = upcomingBosses('eu', midnight - 1, Infinity).filter(e => e.at < midnight + 3 * 3600000);
    assert.deepEqual(slots, [{ at: time(date + 'T' + hour + ':00Z'), names: ['Kutum', 'Golden Pig King'] }]);
  }
});

test('daily and Thursday resets expire exactly on the regional boundary', () => {
  const wed = time('2026-12-16T00:00Z');
  const thu = time('2026-12-17T00:00Z');
  const tasks = [
    { id: 'a', label: 'Gather', period: 'daily', doneUntil: wed },
    { id: 'b', label: 'Guild', period: 'weekly', doneUntil: thu },
  ] as const;
  const status = (now: number) => taskStatus([...tasks], 'eu', now).map(t => t.done);
  assert.deepEqual(status(wed - 1), [true, true]);
  assert.deepEqual(status(wed), [false, true]);
  assert.deepEqual(status(thu), [false, false]);
  assert.equal(nextReset('weekly', thu, 'na'), time('2026-12-24T00:00Z'));
  assert.equal(nextReset('weekly', wed, 'kr'), time('2026-12-16T15:00Z'));
  assert.equal(nextReset('daily', thu, 'sa'), time('2026-12-17T03:00Z'));
  assert.ok(validTasks(tasks));
  assert.ok(!validTasks([tasks[0], tasks[0]]));
  assert.ok(!validTasks([{ ...tasks[1], period: 'test' }]));
  assert.ok(!validTasks([{ ...tasks[0], doneUntil: 'today' }]));
  assert.ok(!validTasks([null]));
});

test('game clock advances faster at night, crossing UTC midnight', () => {
  const dawn = time('2026-12-19T00:20Z');
  const dusk = time('2026-12-18T23:40Z');
  assert.deepEqual(gameClock(dusk), { time: '22:00', night: true, changeAt: dawn });
  assert.equal(gameClock(dusk - 1).time, '21:59');
  assert.equal(gameClock(dawn - 1).time, '06:59');
  assert.deepEqual(gameClock(dawn), { time: '07:00', night: false, changeAt: time('2026-12-19T03:40Z') });
  assert.equal(countdown(1001), '00:00:02');
  assert.equal(countdown(-10), '00:00:00');
  assert.equal(countdown(7 * 86400000), '168:00:00');
});

test('weekly rewards and Shrine clears expire independently at server midnight', () => {
  const wed = time('2026-12-16T23:59:59.999Z');
  const thu = wed + 1;
  const sun = time('2026-12-20T00:00Z');
  for (const region of ['eu', 'na'] as const) {
    const initial = calendarTasks([{ id: 'garmoth', label: 'Garmoth rewards', period: 'weekly', doneUntil: 0 }], region);
    const saved = initial.filter(t => ['garmoth', 'donghae', 'hwanghae', 'embers'].includes(t.id))
      .map(t => updateTask(t, region, wed, 1));
    assert.ok(validTasks(saved));
    const counts = (now: number) => Object.fromEntries(taskStatus(saved, region, now).map(t => [t.id, t.count]));
    assert.deepEqual(counts(wed), { garmoth: 1, donghae: 1, hwanghae: 1, embers: 1 });
    assert.deepEqual(counts(thu), { garmoth: 0, donghae: 1, hwanghae: 1, embers: 0 });
    for (const task of saved) {
      if (['garmoth', 'donghae'].includes(task.id)) Object.assign(task, updateTask(task, region, thu, 1));
    }
    assert.deepEqual(counts(sun - 1), { garmoth: 1, donghae: 2, hwanghae: 1, embers: 0 });
    assert.deepEqual(counts(sun), { garmoth: 1, donghae: 0, hwanghae: 0, embers: 0 });
  }
});

test('legacy checklist migration preserves completions, hidden defaults and a full list through backups', () => {
  const now = time('2026-12-16T12:00Z');
  const doneUntil = nextReset('weekly', now);
  const old: Task[] = [{ id: 'garmoth', label: 'Garmoth rewards', period: 'weekly', doneUntil }];
  for (let i = 0; i < 199; i++) old.push({ id: 'custom-' + i, label: 'Custom', period: 'weekly', doneUntil });
  assert.ok(validators['tasks.eu'](old));
  const migrated = calendarTasks(old, 'eu');
  assert.ok(validators['tasks.eu'](migrated));
  const restored = calendarTasks(JSON.parse(JSON.stringify(migrated)), 'eu');
  const status = taskStatus(restored, 'eu', now);
  assert.equal(status.filter(t => t.done).length, 200);
  assert.equal(status.find(t => t.id === 'garmoth')!.count, 3);
  assert.ok(status.find(t => t.id === 'login')!.hidden);
  assert.ok(!status.find(t => t.id === 'donghae')!.hidden);
  assert.ok(calendarTasks([], 'eu').find(t => t.id === 'garmoth')!.hidden);
  for (const { code } of REGIONS) {
    if (code === 'eu' || code === 'na') continue;
    assert.ok(!calendarTasks(old, code).some(t => t.id === 'donghae' || t.id === 'edana'));
  }
});

test('counters clamp to the activity limit and reject malformed stored progress', () => {
  const now = time('2026-12-16T12:00Z');
  let task: Task = calendarTasks([], 'eu').find(t => t.id === 'donghae')!;
  for (let n = 0; n < 7; n++) task = updateTask(task, 'eu', now, 1);
  assert.equal(task.count, 5);
  assert.equal(taskStatus([task], 'eu', now)[0].done, true);
  assert.equal(updateTask(task, 'eu', now, -1).count, 4);
  assert.equal(updateTask(task, 'eu', task.doneUntil, -1).count, 0);
  for (const invalid of [{ count: 6 }, { count: -1 }, { count: 1.2 }, { target: 0 }, { target: 100 },
    { target: '5' }, { sunday: null }, { period: 'daily' }, { hidden: 'yes' }]) {
    assert.ok(!validTasks([{ ...task, ...invalid }]));
  }
});

test('late NA event crosses midnight in Vienna and New York, stays on Sunday in Pacific time', () => {
  const at = time('2026-12-21T05:45Z');
  assert.deepEqual(upcomingBosses('na', at - 1, 1), [{ at, names: [gift] }]);
  for (const [zone, date, label] of [
    ['Europe/Vienna', '2026-12-21', '06:45'], ['America/New_York', '2026-12-21', '00:45'],
    ['America/Los_Angeles', '2026-12-20', '21:45'], ['Asia/Kathmandu', '2026-12-21', '11:30'],
  ]) {
    const clock = calendarClock(zone);
    const key = time(date + 'T00:00Z');
    const { slots } = calendarWeek('na', key, clock);
    assert.deepEqual(slots.filter(slot => slot.at === at), [{ at, date: key, time: label, names: [gift] }]);
    assert.ok(!calendarWeek('na', key - 7 * day, clock).slots.some(slot => slot.at === at));
  }
});

test('gift schedule clips at provisional maintenance instants independently from cake expiration', () => {
  const first = time('2026-12-17T00:00Z');
  const end = time('2026-12-31T00:00Z');
  for (const { code } of REGIONS) {
    const times = (start: number) => upcomingBosses(code, start - 1, Infinity)
      .filter(e => e.at < start + day && e.names.includes(gift)).map(e => new Date(e.at).toISOString().slice(11, 16));
    const eligible = code === 'eu' || code === 'na';
    assert.deepEqual(times(first), eligible ? ['16:30', code === 'eu' ? '21:30' : '23:30'] : []);
    assert.deepEqual(times(end), eligible ? [code === 'eu' ? '07:30' : '05:45'] : []);
    assert.deepEqual(times(end + day), []);
    const cake = calendarTasks([], code).find(t => t.id === 'cake');
    assert.equal(!!cake, eligible);
    if (!cake) continue;
    const saved = updateTask(cake, code, end - 1);
    assert.equal(saved.doneUntil, end);
    assert.ok(taskStatus([saved], code, end - 1)[0].done);
    assert.ok(!taskStatus([saved], code, end)[0].active);
    assert.deepEqual(updateTask(saved, code, end), saved);
  }
});

test('local calendar matches every countdown instant across viewer and server DST weeks', () => {
  for (const zone of ['Europe/Vienna', 'America/New_York', 'Pacific/Kiritimati', 'Pacific/Pago_Pago']) {
    const clock = calendarClock(zone);
    for (const start of ['2026-03-07T22:00Z', '2026-10-24T21:00Z', '2026-11-01T04:00Z']) {
      const now = time(start);
      const region = 'na';
      const first = calendarWeek(region, clock.dateKey(now), clock).dates[0];
      const shown = [0, 7, 14].flatMap(delta => calendarWeek(region, first + delta * day, clock).slots)
        .filter(t => t.at > now && t.at <= now + day * 7).map(({ at, names }) => ({ at, names }));
      assert.deepEqual(shown, upcomingBosses(region, now, Infinity));
    }
  }
});

test('old Morning Light claims survive in backup without crediting the two independent exchanges', () => {
  const now = time('2026-12-19T15:00Z');
  const old: Task[] = ['pig', 'uturi', 'sangoon', 'bulgasal'].map(id =>
    ({ id, label: id, doneUntil: nextReset('weekly', now), period: 'weekly' }));
  const rows = calendarTasks(old, 'na');
  const ember = rows.find(t => t.id === 'embers')!;
  const crystal = rows.find(t => t.id === 'crystals')!;
  assert.equal(ember.count, undefined);
  for (let i = 0; i < 6; i++) Object.assign(ember, updateTask(ember, 'na', now, 1));
  Object.assign(crystal, updateTask(crystal, 'na', now, 1));
  assert.ok(validTasks(rows));
  const saved = calendarTasks(JSON.parse(JSON.stringify(rows)), 'na');
  const progress = (ms: number) => taskStatus(saved, 'na', ms).filter(t => t.active);
  assert.equal(progress(now).find(t => t.id === 'embers')!.count, 4);
  assert.equal(progress(now).find(t => t.id === 'crystals')!.count, 1);
  assert.equal(progress(ember.doneUntil).find(t => t.id === 'crystals')!.count, 0);
  for (const row of old) {
    assert.equal(saved.find(t => t.id === row.id)!.doneUntil, row.doneUntil);
    assert.ok(!progress(now).some(t => t.id === row.id));
  }
});

test('single event goals, daily drops and barter refresh progress follow independent clocks', () => {
  const now = time('2026-12-19T22:59Z');
  const list = calendarTasks([], 'eu');
  for (const [id, reset] of [
    ['dec26', '2026-12-20T00:00Z'], ['barter', '2026-12-20T06:00Z'], ['twitch', '2026-12-20T12:00Z'],
    ['rbf', '2026-12-24T09:00Z'], ['agent', '2027-01-14T09:00Z'],
  ]) {
    const saved = updateTask(list.find(t => t.id === id)!, 'eu', now);
    assert.equal(saved.doneUntil, time(reset));
    assert.equal(taskStatus([saved], 'eu', time(reset) - 1)[0].done, true);
    assert.equal(taskStatus([saved], 'eu', time(reset))[0].done, false);
  }
  assert.ok(!validTasks([{ id: 'my-event', period: 'once', label: 'fake', doneUntil: 0 }]));
});

test('Class 5 board and Cliff track separately until the final acceptance minute for NA/EU PC', () => {
  const start = time('2026-12-17T13:00Z');
  const reset = time('2026-12-24T00:00Z');
  const end = time('2027-07-01T00:00Z');
  const academy = (t: Task) => t.id.startsWith('olvia-5-');
  assert.ok(!calendarTasks([], 'console_na').some(academy));
  for (const region of ['eu', 'na'] as const) {
    const rows = calendarTasks([], region).filter(academy);
    assert.equal(rows.length, 2);
    assert.ok(rows.every(t => t.hidden));
    const visible = (at: number) => taskStatus(rows, region, at).filter(t => t.active);
    assert.equal(visible(start - 1).length, 0);
    assert.equal(visible(start).length, 2);
    const board = rows.find(t => t.id === 'olvia-5-board')!;
    const cliff = rows.find(t => t.id === 'olvia-5-brawl')!;
    for (let i = 0; i < 4; i++) Object.assign(board, updateTask(board, region, start, 1));
    assert.equal(board.count, 3);
    assert.equal(visible(start).find(t => t.id === cliff.id)!.done, false);
    Object.assign(cliff, updateTask(cliff, region, reset - 1));
    assert.ok(visible(reset - 1).every(t => t.done));
    assert.ok(visible(reset).every(t => t.count === 0));
    assert.equal(visible(end - 1).length, 2);
    assert.equal(updateTask(cliff, region, end - 1).doneUntil, end);
    assert.equal(visible(end).length, 0);
    assert.equal(updateTask(board, region, end), board);
    assert.ok(validTasks(rows));
  }
});

test('HYPERBOOST advances once per completed Thursday week and stops after IV', () => {
  const first = time('2026-12-23T23:59:59.999Z');
  const second = first + 1;
  const start = calendarTasks([], 'eu').find(t => t.id === 'origin-chain')!;
  const status = (at: number) => taskStatus([row], 'eu', at)[0];
  let row = updateTask(start, 'eu', first, 1);
  assert.equal(status(first).steps, 1);
  assert.equal(status(first).done, true);
  assert.equal(updateTask(row, 'eu', first, 1).steps, 1);
  assert.equal(status(second).done, false);
  assert.match(status(second).label, / II$/);
  row = updateTask(row, 'eu', second);
  assert.equal(status(second).steps, 2);
  row = updateTask(row, 'eu', second);
  assert.equal(status(second).steps, 1);
  row = updateTask(row, 'eu', second);
  assert.ok(validTasks([row]));
  row = calendarTasks(JSON.parse(JSON.stringify([{ ...row, hidden: true }])), 'eu').find(t => t.id === 'origin-chain')!;
  const third = second + day * 21;
  assert.equal(status(third).hidden, true);
  assert.match(status(third).label, / III$/);
  row = updateTask(row, 'eu', third, 1);
  const fourth = third + day * 7;
  assert.match(status(fourth).label, / IV$/);
  row = updateTask(row, 'eu', fourth, 1);
  const later = fourth + day * 70;
  assert.equal(status(later).finished, true);
  assert.equal(status(later).done, true);
  assert.equal(updateTask(row, 'eu', later, 1).steps, 4);
  for (const steps of [5, -1, 0.1, '1']) assert.ok(!validTasks([{ ...row, steps }]));
  assert.ok(!validTasks([{ ...row, id: 'my-task' }]));
});

test('each Edania zone logs independently of the shared Throne fight and resets on Thursday', () => {
  const now = time('2026-12-23T23:59:59Z');
  const all = calendarTasks([], 'na');
  const zones = taskStatus(all, 'na', now).filter(t => t.info?.spot && t.info.hint.includes('Edania'));
  assert.equal(new Set(zones.map(t => t.info?.spot)).size, 10);
  const saved = all.map(task => zones.some(zone => zone.id === task.id) ? updateTask(task, 'na', now) : task);
  const progress = (at: number) => taskStatus(saved, 'na', at);
  assert.equal(progress(now).filter(t => t.done).length, 10);
  assert.equal(progress(now).find(t => t.id === 'edana')!.count, 0);
  assert.equal(progress(now + 1000).filter(t => t.done).length, 0);
});

test('old four-trade crystal backups retain progress under the new cap across NA and EU', () => {
  const now = time('2026-12-19T13:06Z');
  const doneUntil = nextReset('weekly', now);
  for (const region of ['eu', 'na'] as const) {
    for (const count of [2, 4, undefined]) {
      const backup: Task[] = [
        { id: 'crystals', label: 'Primordial Crystal x8', period: 'weekly', target: 4, doneUntil, count },
        { id: 'embers', label: 'Embers of the Primordial x1', period: 'weekly', target: 4, doneUntil, count: 4 },
      ];
      assert.ok(validTasks(backup));
      const rows = calendarTasks(backup, region);
      const crystals = rows.find(t => t.id === 'crystals')!;
      const embers = rows.find(t => t.id === 'embers')!;
      const [restored, unchanged] = taskStatus([crystals, embers], region, now);
      assert.deepEqual([restored.count, restored.target, restored.done], [count ?? 4, 8, false]);
      assert.deepEqual([unchanged.count, unchanged.target, unchanged.done], [4, 4, true]);
      for (let n = 0; n < 8; n++) Object.assign(crystals, updateTask(crystals, region, now, 1));
      assert.ok(validTasks(rows));
      const saved = calendarTasks(JSON.parse(JSON.stringify(rows)), region);
      const after = saved.find(t => t.id === 'crystals')!;
      assert.equal(after.count, 8);
      assert.equal(updateTask(after, region, now, -1).count, 7);
      assert.equal(taskStatus([after], region, doneUntil)[0].count, 0);
    }
  }
});

test('Grim daily claim has its own PC window and survives backup independently of the exchange', () => {
  const start = time('2026-12-18T00:00Z');
  const end = time('2027-01-14T00:00Z');
  const exchangeEnd = time('2027-01-14T09:00Z');
  const old: Task[] = [
    { id: 'grim', period: 'once', label: "Grim Reaper's Trial", doneUntil: exchangeEnd, hidden: true },
    { id: 'challenges', period: 'daily', label: 'Claim daily challenges', doneUntil: start + day },
  ];
  assert.ok(validTasks(old));
  for (const { code } of REGIONS) {
    const profile = calendarTasks(old, code);
    const rows = profile.filter(task => task.id.startsWith('grim'));
    if (code !== 'na' && code !== 'eu') {
      assert.equal(rows.length, 0);
      continue;
    }
    const daily = rows.find(row => row.period === 'daily')!;
    const exchange = rows.find(row => row.period === 'once')!;
    assert.equal(daily.hidden, false);
    assert.equal(exchange.hidden, true);
    const active = taskStatus(profile, code, start).filter(t => t.active && !t.hidden);
    assert.equal(active.find(t => t.id === 'challenges')?.done, true);
    assert.equal(active.find(t => t.id === daily.id)?.done, false);
    assert.deepEqual(taskStatus(rows, code, start - 1).filter(t => t.active).map(t => t.id), ['grim']);
    assert.equal(updateTask(daily, code, start - 1), daily);
    const saved = [{ ...updateTask(daily, code, start), hidden: true }, exchange];
    assert.ok(validTasks(saved));
    const restored = calendarTasks(JSON.parse(JSON.stringify(saved)), code).filter(t => t.id.startsWith('grim'));
    const status = (at: number) => taskStatus(restored, code, at);
    assert.equal(status(start).find(t => t.id === daily.id)?.hidden, true);
    assert.equal(status(start).find(t => t.id === daily.id)?.target, 1);
    assert.ok(status(start + day - 1).every(t => t.done));
    assert.deepEqual(status(start + day).filter(t => t.done).map(t => t.id), ['grim']);
    assert.equal(updateTask(daily, code, end - 1).doneUntil, end);
    assert.equal(updateTask(daily, code, end), daily);
    assert.deepEqual(status(end).filter(t => t.active && t.done).map(t => t.id), ['grim']);
    assert.ok(status(exchangeEnd).every(t => !t.active));
  }
});

test('Defies the End quest count rolls over on Thursday independently of the Twilight gift', () => {
  const reset = time('2026-12-24T00:00Z');
  const rows = calendarTasks([], 'eu');
  let chain = rows.find(t => t.id === 'defies-end')!;
  const gift = rows.find(t => t.id === 'twilight')!;
  for (let i = 0; i < 16; i++) chain = updateTask(chain, 'eu', reset - 1, 1);
  assert.equal(chain.count, 15);
  assert.equal(chain.doneUntil, reset);
  assert.deepEqual(taskStatus([chain, gift], 'eu', reset - 1).map(t => t.done), [true, false]);
  assert.deepEqual(taskStatus([chain, updateTask(gift, 'eu', reset - 1)], 'eu', reset).map(t => t.done), [false, true]);
});
