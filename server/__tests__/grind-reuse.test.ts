import assert from 'node:assert/strict';
import test from 'node:test';
import { buildForecasts } from '../../src/grind/buffPreview';
import { itemFor } from '../../src/grind/catalog';
import { ballEnds, dropBonus, dropDefaults } from '../../src/grind/dropBuffs';
import { estimate, snapshot } from '../../src/grind/forecast';
import {
  fresh, historyRows, initial, repeatReason, repeatRun, summarize, totals, validProfile, type Session,
} from '../../src/grind/model';
import { SPOTS } from '../../src/grind/spots';
import { addSupply, setDuration } from '../../src/grind/supplies';
import { marketSupply } from '../../src/grind/supplyQuotes';
import { defaults } from '../../src/market/validation';

const castle = SPOTS.find(s => s.id === 'zephyrus-castle')!;
const hour = 3600000;
const day = 24 * hour;
const now = ballEnds + day;
const run: Session = {
  spot:castle.name, zone:castle.id, ended:now - day, durationMs:hour, trash:400, price:castle.price,
  costs:19000, extra:100000, drops:[{ item:'Rare', quantity:0, counted:true, unitNet:20 }], notes:'Old run',
};

test('repeat rebuilds the setup with current eligibility, supply use and fresh prices only', () => {
  const line = (key: string) => addSupply([], itemFor(key)!, hour)[0];
  const old: Session = {
    ...run, price:1,
    buffs:{ ...dropDefaults, ball:true, dellus:true, camp:4, edana:true, node:20,
      manualRate:320.5, manualAmount:0, scroll:2 },
    supplies:[
      { ...line('harmony'), uses:12, automatic:false, unit:100, source:'manual' },
      { ...line('simple'), unit:456, source:'market', checkedAt:run.ended },
      { ...line('luck-4'), unit:0, source:'free' },
      { ...line('hp'), uses:30 },
      { key:'custom-a', name:'Custom item', unit:77, uses:9, automatic:false, source:'manual' },
    ],
  };
  const profile = { ...initial, history:[old] };
  const before = structuredClone(profile);
  assert.ok(validProfile(profile));
  const result = repeatRun(profile, structuredClone(old), 'eu', now);
  assert.ok(validProfile(result));
  assert.deepEqual(profile, before);
  assert.equal(result.history, profile.history);
  const { supplies, buffs, ...blank } = result.draft;
  assert.deepEqual(blank, fresh(castle));
  assert.deepEqual(buffs, { ...old.buffs, ball:false, dellus:false });
  assert.equal(dropBonus(buffs!, true, supplies).rate, 320.5);
  assert.deepEqual(supplies!.filter(marketSupply).map(s => [s.key, s.unit, s.checkedAt]),
    [['harmony', null, undefined], ['simple', null, undefined]]);
  assert.deepEqual(setDuration(supplies!, hour + 1).map(s => [s.key, s.uses, s.unit]),
    [['harmony', 4, null], ['simple', 1, null], ['luck-4', 2, 40000000], ['custom-a', null, null]]);
  assert.equal(repeatRun(result, old, 'eu', now), result);
});

test('repeat protects edits, covers legacy zone names and refuses deleted or changed runs', () => {
  const alias = { ...run, spot:'Zephyrus Castle', zone:undefined };
  const profile = { ...initial, history:[alias] };
  assert.equal(repeatRun(profile, alias, 'eu').draft.spotId, castle.id);
  for (const change of [{ price:0 }, { notes:'in progress' }, { started:0 }, { drops:run.drops }]) {
    const active = { ...profile, draft:{ ...profile.draft, ...change } };
    assert.ok(repeatReason(active, alias));
    assert.equal(repeatRun(active, alias, 'eu'), active);
  }
  const custom = { ...castle, id:'custom-x', name:'My spot' };
  const session = { ...run, spot:custom.name, zone:custom.id };
  const active = { ...initial, custom:[custom], history:[session] };
  assert.equal(repeatRun(active, session, 'eu').draft.spotId, custom.id);
  const deleted = { ...active, custom:[] };
  assert.equal(repeatRun(deleted, session, 'eu'), deleted);
  assert.equal(repeatRun(profile, { ...alias, notes:'stale' }, 'eu'), profile);
});

test('history filters retain original positions, elapsed-time weighting and lifetime earnings', () => {
  const latest = { ...run, trash:0, extra:100, costs:0 };
  const sessions = [
    { ...latest, zone:SPOTS[0].id, spot:SPOTS[0].name }, latest,
    { ...latest, ended:now - 8 * day },
    { ...latest, spot:'Zephyrus Castle', zone:undefined, durationMs:3 * hour, extra:900, ended:now - 7 * day },
  ];
  const rows = historyRows(sessions, 7, castle.name, now);
  assert.deepEqual(rows.map(row => row.index), [1, 3]);
  assert.equal(rows[0].session, sessions[1]);
  assert.equal(totals(rows.map(row => row.session)).perHour, 250);
  assert.equal(historyRows(sessions, 30, castle.name, now).length, 3);
  assert.equal(summarize({ ...initial, opening:50, history:sessions }).saved, 1250);
});

test('a personal trash baseline scales measured speed once and applies chance independently', () => {
  const spot = SPOTS.find(s => s.id === 'tunkuta')!;
  const sample = { spot:spot.id, hours:1, samples:1, baseTrash:5000,
    items:[1, 12257, 44455, 45014].map(id => ({ id, base:2, byAmount:4, observed:6, hours:1, samples:1 })) };
  const setup = { ...dropDefaults, manualAmount:100, manualRate:100 };
  const pace = { trash:20000, amount:100 };
  const calculate = (manualAmount: number, manualRate: number) => {
    const f = estimate(spot, { ...setup, manualAmount, manualRate }, defaults, 'My runs', snapshot('eu'), sample, pace);
    return [f.trash, ...[1, 12257, 44455, 45014, 9778].map(id => f.rows.find(d => d.id === id)!.count)];
  };
  assert.deepEqual(calculate(100, 100), [20000, 6, 8, 16, 6, null]);
  assert.deepEqual(calculate(150, 100), [25000, 6, 8, 20, 6, null]);
  assert.deepEqual(calculate(100, 200), [20000, 6, 12, 16, 6, null]);
  assert.equal(estimate(spot, setup, defaults, 'Community', snapshot('eu'), undefined, pace).total, null);
});

test('ranking and buff preview use the same pace, scoped to one zone, with a reversible baseline', () => {
  const other = SPOTS[0];
  const setup = { ...dropDefaults, scroll:2 };
  const forecasts = (trash?: number) => buildForecasts([castle, other], { setup, spot:castle.id }, [],
    'Reference', snapshot('eu'), defaults, undefined, now, trash == null ? undefined : { [castle.id]:{ trash, amount:100 } });
  const standard = forecasts();
  const focused = forecasts(31640);
  const selected = focused.get(castle.id)!;
  assert.equal(selected.forecast.trash, 31640);
  assert.equal(selected.forecastFor({ ...setup, scroll:1 }).trash, 23730);
  assert.equal(selected.forecast.rows.find(r => r.id === 821250)!.count, 9.3);
  assert.ok(selected.forecast.total! > standard.get(castle.id)!.forecast.total!);
  assert.deepEqual(focused.get(other.id)!.forecast, standard.get(other.id)!.forecast);
  for (const invalid of [undefined, 0, NaN, 1.1, 1000001]) {
    assert.deepEqual(forecasts(invalid).get(castle.id)!.forecast, standard.get(castle.id)!.forecast);
  }
});
