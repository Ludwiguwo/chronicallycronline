import test from 'node:test';
import assert from 'node:assert/strict';
import { defaults } from '../../src/market/validation';
import { fresh, initial, profit, saveSession, validProfile } from '../../src/grind/model';
import { adjustment, byContribution, estimate, personalRates, snapshot } from '../../src/grind/forecast';
import { amounts, applyBuffs, atSpot, ballEnds, calculatedBonus, dellusEnds, dropBonus, dropDefaults, forPlanning, validSetup } from '../../src/grind/dropBuffs';
import { SPOTS } from '../../src/grind/spots';
import { lootNames } from '../../src/grind/rates';
import { measurement } from '../../src/grind/poolClient';
import { validObservation, validPoolAmount } from '../../shared/pool.js';

const goal = SPOTS.find(s => s.id === 'zephyrus-castle')!;
const gold = { ...dropDefaults, scroll: 2 };
const blue = { ...dropDefaults, scroll: 1 };

test('effective totals override independent axes while preserving the original sources and area limits', () => {
  const setup = { ...gold, fever:150, other:250, arsha:true, node:20, edana:true, manualRate:320, manualAmount:100 };
  const calculated = calculatedBonus(setup, true);
  assert.equal(calculated.rate, 460);
  assert.equal(calculated.amount, 250);
  const f = estimate(goal, setup, defaults, 'Reference', snapshot('eu'));
  assert.equal(f.trash, 15820);
  assert.equal(f.rows.find(d => d.id === 821250)!.count, 9.765);
  assert.equal(f.rows.find(d => d.sid === 1)!.count, null);
  assert.deepEqual(dropBonus({ ...setup, manualRate:undefined }, true), { ...calculated, amount:100 });
  assert.deepEqual(dropBonus({ ...setup, manualAmount:undefined }, true), { ...calculated, rate:320 });
  const moved = atSpot({ setup, spot:goal.id }, 'orc-camp-elvia', 'eu');
  assert.equal(dropBonus(moved, false).rate, 320);
  assert.equal(calculatedBonus(moved, false).rate, 350);
  const reset = dropBonus({ ...setup, manualRate:0, manualAmount:0 }, true);
  assert.equal(adjustment('rate', reset), 1);
  assert.equal(adjustment('amount', reset), 1);
  assert.equal(validSetup({ ...gold, manualRate:500, manualAmount:350 }), true);
  for (const n of [null, '20', NaN, Infinity, -1, 320.25, 500.5]) {
    assert.equal(validSetup({ ...gold, manualRate:n }), false);
    assert.equal(validSetup({ ...gold, manualAmount:n }), false);
  }
  assert.equal(validSetup({ ...gold, manualAmount:351 }), false);
});

test('manual totals survive the log and normalize only measured drops without widening the shared pool', () => {
  const plan = { spot:goal.id, setup:{ ...gold, manualRate:320.5, manualAmount:0, camp:5 } };
  const applied = applyBuffs(atSpot(plan, goal.id, 'eu'), [], 3600000);
  const counted = { id:821250, item:lootNames[821250], quantity:4, unitNet:128 };
  const drops = [counted, { id:821251, item:lootNames[821251], quantity:0, unitNet:0, counted:true },
    { id:16001, item:lootNames[16001], quantity:0, unitNet:250 },
    { id:12094, sid:1, item:'PRI: Deboreka Ring', quantity:1, unitNet:0 }];
  const draft = { ...fresh(goal), ...applied, trash:10000, banked:3600000, drops };
  const profile = saveSession({ ...initial, plan, draft }, ballEnds, 'eu');
  assert.ok(validProfile(profile));
  const run = profile.history[0];
  assert.equal(run.supplies!.length, 1);
  assert.equal(profit(run), 10000 * goal.price + 4 * 128 - 50000000);
  const rates = personalRates(goal, profile.history)!;
  assert.equal(rates.baseTrash, 10000);
  assert.deepEqual(rates.items.map(d => [d.id, d.base]), [[821250, 4 / 4.205], [821251, 0]]);
  const sample = measurement(run, 'eu', false)!.sample;
  assert.equal(sample.rate, 320.5);
  assert.equal(sample.amount, 0);
  assert.deepEqual(sample.items, [[821250, 4], [821251, 0]]);
  assert.ok(validObservation(sample));
  assert.ok(measurement(run, 'eu', true)!.sample.items.some(([id, n]) => id === 16001 && n === 0));
  assert.deepEqual(run.drops, drops);
  const local = { ...run, buffs:{ ...plan.setup, manualAmount:137 } };
  assert.ok(validProfile({ ...profile, history:[local] }));
  assert.equal(validPoolAmount(137), false);
  assert.equal(validObservation(measurement(local, 'eu', false)!.sample), false);
});

test('chance, exceptional sources and amount cap independently, including exclusive choices', () => {
  const full = { ...gold, fever: 150, blessing: 2, ball: true, hot: 150, fortune: true, fortuna: 30,
    arsha: true, shrine: true, conquest: 50, node: 20, edana: true, dellus: true };
  assert.deepEqual(dropBonus(full, true), { rate:500, amount:350, ordinary:400, regular:300,
    extra:280, capped:100, beyondCap:80, camp:0 });
  assert.equal(dropBonus(full, false).rate, 480);
  assert.equal(validSetup(full), true);
  assert.equal(validSetup({ ...full, blessing:[1, 2] }), false);
  assert.equal(validSetup({ ...full, rateScroll:5 }), false);
  assert.equal(validSetup({ ...full, fortuna:50 }), false);
  const x = dropBonus({ ...gold, rateScroll:4, luck:5, node:3 }, false);
  assert.equal(x.rate, 144);
  assert.equal(adjustment('rate', x), 2.44);
  assert.equal(adjustment('amount', x), 2);
  assert.equal(adjustment('fixed', x), 1);
  assert.equal(adjustment('unknown', x), 1);
});

test('scoped and time-limited buffs leave historical observations intact', () => {
  const setup = { ...blue, ball:true, dellus:true, node:19, edana:true };
  const moved = atSpot({ setup, spot:goal.id }, 'orc-camp-elvia', 'na', dellusEnds - 1);
  assert.deepEqual(moved, { ...setup, node:0, edana:false });
  assert.equal(forPlanning(setup, 'eu', dellusEnds).dellus, false);
  assert.equal(forPlanning(setup, 'eu', ballEnds - 1).ball, true);
  assert.equal(forPlanning(setup, 'eu', ballEnds).ball, false);
  for (const region of ['kr', 'console_na', 'sea']) {
    assert.deepEqual(forPlanning(setup, region, dellusEnds - 1), { ...setup, ball:false, dellus:false });
  }
  const p = { ...initial, draft:{ ...fresh(goal), trash:100, banked:3600000, buffs:setup } };
  const old = saveSession(p, dellusEnds - 1, 'eu');
  const current = saveSession(p, ballEnds, 'eu');
  assert.equal(measurement(old.history[0], 'eu', false)!.sample.rate -
    measurement(current.history[0], 'eu', false)!.sample.rate, 150);
});

test('tent handoff charges once, changing level replaces it, resetting removes it, paid earlier stays free', () => {
  const ms = 3600001;
  const five = applyBuffs({ ...gold, camp:5 }, [], ms);
  assert.equal(five.supplies[0].uses, 2);
  assert.equal(dropBonus(gold, false, five.supplies).rate, 150);
  const three = applyBuffs({ ...gold, camp:3 }, five.supplies, ms);
  assert.equal(three.supplies.length, 1);
  const draft = { ...fresh(goal), ...three, banked:ms };
  assert.equal(profit(draft), -60000000);
  const owned = three.supplies.map(s => ({ ...s, source:'free' as const, unit:0 }));
  assert.deepEqual(applyBuffs({ ...blue, camp:3 }, owned, ms).supplies, owned);
  assert.equal(profit({ ...draft, supplies:owned }), 0);
  assert.deepEqual(applyBuffs(dropDefaults, owned, ms).supplies, []);
});

test('regional contribution order uses full precision, puts even a measured zero before unknowns', () => {
  const eu = estimate(goal, gold, defaults, 'Reference', snapshot('eu'));
  const na = estimate(goal, gold, defaults, 'Reference', snapshot('na'));
  assert.deepEqual(eu.rows.slice(0, 4).map(r => [r.id, Math.round(r.silver!)]),
    [[821317,85649200],[12094,73677240],[11882,61155185],[821250,53044875]]);
  assert.equal(na.rows[0].id, 821250);
  const missing = new Map(snapshot('na').prices);
  missing.delete(821250);
  const partial = estimate(goal, gold, defaults, 'Reference', { region:'na', prices:missing });
  assert.equal(partial.rows.find(r => r.id === 821250)!.silver, null);
  assert.equal(partial.rows[0].id, 12094);
  assert.ok(partial.total! < na.total!);
  assert.equal(snapshot('console_na').prices.size, 0);
  const tied = [1.01, null, 0, 1.02, null, 1.01].map((silver, i) => ({ silver, i }));
  assert.deepEqual(tied.sort(byContribution).map(r => r.i), [3,0,5,2,1,4]);
});

test('scroll switch reorders frequent vendor loot vs an expensive rare without changing rare chance', () => {
  const spot = SPOTS.find(s => s.id === 'swamp-naga-habitat-elvia')!;
  const low = estimate(spot, blue, defaults, 'Reference', snapshot('eu'));
  const high = estimate(spot, gold, defaults, 'Reference', snapshot('eu'));
  assert.ok(low.total! < high.total!);
  assert.deepEqual(low.rows.slice(1,3).map(d => d.id), [768160,44485]);
  assert.deepEqual(high.rows.slice(1,3).map(d => d.id), [44485,768160]);
  assert.equal(low.rows[1].silver, high.rows[2].silver);
  assert.ok(high.rows[1].net! < high.rows[2].net!);
  assert.equal(high.rows[1].net, 17000);
  assert.equal(high.rows[1].silver, 1448 * 17000);
  const noVP = estimate(spot, blue, { ...defaults, valuePack:false }, 'Reference', snapshot('eu'));
  assert.equal(noVP.rows[1].id, 44485);
  assert.equal(noVP.rows[1].net, 17000);
});

test('personal samples use buff-adjusted exposure and explicit counts, never infer skipped or enhanced drops', () => {
  const oneHour = { ...fresh(goal), banked:3600000, trash:10000, notes:'private' };
  const counted = { id:821250, item:lootNames[821250], quantity:3, unitNet:128 };
  const a = saveSession({ ...initial, draft:{ ...oneHour, drops:[counted] } }, 1);
  const b = saveSession({ ...a, draft:{ ...oneHour, buffs:gold, trash:20000,
    drops:[{ ...counted, quantity:0, counted:true }] } }, 2);
  assert.ok(validProfile(b));
  const history = [...b.history, { ...a.history[0], drops:[], ended:3 },
    { ...a.history[0], buffs:undefined, trash:1, ended:4 }];
  const rates = personalRates(goal, history)!;
  assert.equal(rates.samples, 3);
  assert.equal(rates.baseTrash, 10000);
  assert.deepEqual(rates.items, [{ id:821250, samples:2, hours:2, base:1, byAmount:1, observed:1.5 }]);
  const result = estimate(goal, gold, defaults, 'My runs', snapshot('eu'), rates);
  assert.equal(result.rows[0].count, 2);
  assert.equal(result.trash, 20000);
  assert.equal(result.rows[1].count, null);
  const share = measurement(b.history[0], 'eu', false)!.sample;
  assert.deepEqual(share.items, [[821250, 0]]);
  assert.ok(!JSON.stringify(share).includes('private'));
  assert.equal(estimate(goal, gold, defaults, 'Community', snapshot('eu')).total, null);
  assert.equal(estimate(goal, gold, defaults, 'Reference', snapshot('eu'), rates).samples, undefined);
});

test('pool accepts each selectable Golden Pig amount on its own and combined', () => {
  for (let blessing = 0; blessing < amounts.length; blessing++) for (const fever of [0,100,150]) {
    const s = { ...gold, fever, blessing };
    const obs = measurement({ spot:goal.name, zone:goal.id, ended:500, durationMs:900000,
      ...fresh(goal), trash:1870, buffs:s }, 'eu', false)!.sample;
    assert.equal(obs.amount, amounts[blessing] + fever + 100);
    assert.ok(validObservation(obs));
    assert.equal(validObservation({ ...obs, amount:obs.amount + 1 }), false);
  }
});
