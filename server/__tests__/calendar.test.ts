import assert from 'node:assert/strict';
import test from 'node:test';
import { REGIONS } from '../../shared/types';
import { countdown, gameClock, nextReset, upcomingBosses } from '../../src/calendar/schedule';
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
    const saved = initial.filter(t => ['garmoth', 'donghae', 'hwanghae', 'uturi'].includes(t.id))
      .map(t => updateTask(t, region, wed, 1));
    assert.ok(validTasks(saved));
    const counts = (now: number) => Object.fromEntries(taskStatus(saved, region, now).map(t => [t.id, t.count]));
    assert.deepEqual(counts(wed), { garmoth: 1, donghae: 1, hwanghae: 1, uturi: 1 });
    assert.deepEqual(counts(thu), { garmoth: 0, donghae: 1, hwanghae: 1, uturi: 0 });
    for (const task of saved) {
      if (['garmoth', 'donghae'].includes(task.id)) Object.assign(task, updateTask(task, region, thu, 1));
    }
    assert.deepEqual(counts(sun - 1), { garmoth: 1, donghae: 2, hwanghae: 1, uturi: 0 });
    assert.deepEqual(counts(sun), { garmoth: 1, donghae: 0, hwanghae: 0, uturi: 0 });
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
