import assert from 'node:assert/strict';
import test from 'node:test';
import type { Pool } from '../../shared/pool';
import { buildForecasts, editPlan, selectedPreview } from '../../src/grind/buffPreview';
import { ballEnds, dropDefaults } from '../../src/grind/dropBuffs';
import { snapshot } from '../../src/grind/forecast';
import { fresh } from '../../src/grind/model';
import { SPOTS } from '../../src/grind/spots';
import { defaults } from '../../src/market/validation';

const castle = SPOTS.find(s => s.id === 'zephyrus-castle')!;
const camp = SPOTS.find(s => s.id === 'orc-camp-elvia')!;
const spots = [camp, castle];
const gold = { ...dropDefaults, scroll: 2 };
const blue = { ...dropDefaults, scroll: 1 };
const plan = { spot: camp.id, setup: gold };
const crystal = 821250;

test('only an open visible zone gets its table forecast, even with a plan at another spot', () => {
  const forecasts = buildForecasts(spots, plan, [], 'Reference', snapshot('eu'), defaults, undefined, ballEnds);
  assert.equal(selectedPreview(spots, null, forecasts), undefined);
  assert.equal(selectedPreview(spots, 'deleted', forecasts), undefined);
  assert.equal(selectedPreview([camp], castle.id, forecasts), undefined);
  const preview = selectedPreview(spots, castle.id, forecasts)!;
  assert.equal(preview.spot.id, castle.id);
  assert.equal(preview.forecast, forecasts.get(castle.id)!.forecast);
  const comparison = preview.forecastFor(blue);
  assert.equal(preview.forecast.trash, 15820);
  assert.equal(comparison.trash, 11865);
  for (const result of [preview.forecast, comparison]) {
    assert.equal(result.hours, 10751);
    assert.equal(result.rows.find(r => r.id === crystal)!.count, 4.65);
  }
});

test('both scrolls value the same personal counts at current regional prices and sale settings', () => {
  const run = { ...fresh(castle), zone: castle.id, spot: castle.name, ended: 1, durationMs: 3600000,
    buffs: gold, trash: 12000, drops: [{ id: crystal, item: "Herald's Crystal", quantity: 2, unitNet: 17 }] };
  const prices = { region: 'na' as const, prices: new Map([[crystal, 10000000]]), fetchedAt: ballEnds };
  const forPrices = (current: typeof prices) => buildForecasts(spots, plan, [run], 'My runs', current,
    { ...defaults, valuePack: false }, undefined, ballEnds);
  const forecasts = forPrices(prices);
  const preview = selectedPreview(spots, castle.id, forecasts)!;
  for (const [result, trash] of [[preview.forecast, 12000], [preview.forecastFor(blue), 9000]] as const) {
    assert.equal(result.region, 'na');
    assert.equal(result.samples, 1);
    assert.equal(result.trash, trash);
    assert.equal(result.total, trash * castle.price + 2 * 6500000);
  }
  const refreshed = forPrices({ ...prices, prices: new Map([[crystal, 12000000]]) }).get(castle.id)!;
  assert.equal(refreshed.forecast.total, 12000 * castle.price + 2 * 7800000);
  assert.equal(refreshed.forecastFor(blue).total, 9000 * castle.price + 2 * 7800000);
  const empty = selectedPreview(spots, camp.id, forecasts)!;
  assert.equal(empty.forecast.total, null);
  assert.equal(empty.forecastFor(blue).trash, null);
});

test('community comparisons require the selected region and distinguish missing evidence from service failure', () => {
  const sample = { spot: castle.id, samples: 5, hours: 4, baseTrash: 8100, items: [] };
  function preview(pool: Pool | null | undefined) {
    const forecasts = buildForecasts(spots, plan, [], 'Community', snapshot('eu'), defaults, pool, ballEnds);
    return selectedPreview(spots, castle.id, forecasts)!;
  }
  assert.equal(preview(undefined).poolStatus, 'loading');
  assert.equal(preview(null).poolStatus, 'unavailable');
  assert.equal(preview({ region: 'eu', spots: [] }).poolStatus, undefined);
  const wrong = preview({ region: 'na', spots: [sample] });
  assert.equal(wrong.forecast.total, null);
  assert.equal(wrong.forecastFor(blue).total, null);
  const local = preview({ region: 'eu', spots: [sample] });
  assert.equal(local.forecast.trash, 16200);
  assert.equal(local.forecastFor(blue).trash, 12150);
});

test('global edits preserve saved area effects until another zone gets its own node', () => {
  const saved = { spot: castle.id, setup: { ...gold, node: 20, edana: true } };
  function bonuses(current: typeof saved) {
    const forecasts = buildForecasts(spots, current, [], 'Reference', snapshot('eu'), defaults, undefined, ballEnds);
    return spots.map(spot => {
      const { rate, amount } = forecasts.get(spot.id)!.forecast.buffs;
      return [spot.id, rate, amount];
    });
  }
  const edited = editPlan(saved, camp.id, blue);
  const expected = [[camp.id, 100, 50], [castle.id, 210, 50]];
  assert.deepEqual(bonuses(editPlan(saved, undefined, blue)), expected);
  assert.deepEqual(bonuses(edited), expected);
  const moved = editPlan(edited, camp.id, { ...blue, node: 8 });
  assert.deepEqual(bonuses(moved), [[camp.id, 104, 50], [castle.id, 100, 50]]);
  assert.deepEqual(bonuses(editPlan(moved, camp.id, dropDefaults)), [[camp.id, 0, 0], [castle.id, 0, 0]]);
});

test('older plans and comparisons both honor the planning date for expired buffs', () => {
  const legacy = { ...gold, dellus: true };
  for (const key of ['ball', 'fortuna', 'fortune']) Reflect.deleteProperty(legacy, key);
  const saved = { spot: castle.id, setup: legacy };
  const previews = buildForecasts(spots, saved, [], 'Reference', snapshot('eu'), defaults, undefined, ballEnds);
  const preview = previews.get(castle.id)!;
  assert.equal(preview.forecast.buffs.rate, 100);
  assert.equal(preview.forecastFor({ ...legacy, scroll: 1 }).buffs.rate, 100);
  assert.equal(legacy.dellus, true);
});
