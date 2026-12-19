import { test } from 'node:test';
import assert from 'node:assert/strict';
import { itemFor } from '../../src/grind/catalog';
import { dropDefaults } from '../../src/grind/dropBuffs';
import {
  bySpot, gross, hasDraft, initial, profit, rate, saveSession, summarize, unpriced, unpricedLoot, validProfile,
} from '../../src/grind/model';
import { addSupply, makePreset, recall, setDuration, supplyTotals, validSupplies } from '../../src/grind/supplies';
import type { Supply } from '../../src/grind/supplyTypes';
import { validators } from '../../src/grind/validation';
import { makeBackup, readStored, restoreBackup, writeStored } from '../../src/lib/storage';

const minute = 60_000;
const now = 1_798_000_000_000;
const loot = {
  ...initial.draft, trash: 10_000, price: 18_000,
  drops: [{ item: 'Black Stone', quantity: 1_000, unitNet: 300_000 }], extra: 20_000_000,
};

function line(key: string, durationMs = 0): Supply {
  return addSupply([], itemFor(key)!, durationMs)[0];
}

function setup(durationMs: number): Supply[] {
  return [
    { ...line('simple', durationMs), source: 'manual', unit: 500_000 },
    { ...line('frenzy', durationMs), source: 'market', checkedAt: now, unit: 2_000_000 },
    { ...line('courage', durationMs), source: 'stale', checkedAt: now - 60 * minute, unit: 5_000_000 },
    line('luck-5', durationMs),
  ];
}

test('fresh coverage charges only started intervals, down to a single millisecond', () => {
  const edge = 20 * minute;
  for (const [ms, uses] of [[0, 0], [1, 1], [edge - 1, 1], [edge, 1], [edge + 1, 2]]) {
    const supply = line('frenzy', ms);
    assert.equal(supply.uses, uses);
    assert.equal(setDuration([line('frenzy')], ms)[0].uses, uses);
    const draft = { ...loot, banked: ms, supplies: [supply] };
    const saved = saveSession({ ...initial, draft }, now);
    assert.equal(saved.history[0]?.durationMs, ms || undefined);
  }
  assert.ok(hasDraft({ ...initial.draft, supplies: [line('frenzy')] }));
});

test('coverage and net silver match the selected items at short, full and mixed-hour durations', () => {
  for (const [minutes, counts, cost, net] of [
    [30, [1, 2, 2, 1], 64_500_000, 435_500_000],
    [60, [1, 3, 3, 1], 71_500_000, 428_500_000],
    [61, [1, 4, 4, 2], 128_500_000, 371_500_000],
    [120, [1, 6, 6, 2], 142_500_000, 357_500_000],
    [187, [2, 10, 10, 4], 271_000_000, 229_000_000],
  ] as const) {
    const banked = minutes * minute;
    const supplies = setup(banked);
    const draft = { ...loot, banked, supplies };
    assert.deepEqual(supplies.map(l => l.uses), counts);
    assert.deepEqual(supplyTotals(supplies), { total: cost, partial: false });
    assert.equal(gross(draft), 500_000_000);
    assert.equal(profit(draft), net);
    const saved = saveSession({ ...initial, draft }, now);
    assert.equal(saved.history[0].durationMs, banked);
    assert.equal(profit(saved.history[0]), net);
    if (minutes === 30) assert.equal(rate(net, banked), 871_000_000);
    if (minutes === 187) assert.equal(rate(net, banked), 73_475_936);
  }
});

test('manual counts including zero survive duration changes and edits use the original effect and price', () => {
  const banked = 30 * minute;
  const supplies = setup(banked);
  supplies[0] = { ...supplies[0], automatic: false, uses: 0 };
  assert.equal(profit({ ...loot, supplies }), 436_000_000);
  supplies[1] = { ...supplies[1], minutes: 15 };
  supplies[2] = { ...supplies[2], automatic: false, uses: 1 };
  const draft = { ...loot, banked, supplies };
  const saved = saveSession({ ...initial, draft }, now);
  const original = saved.history[0].supplies!;
  supplies[1].unit = 10;
  const edited = setDuration(original, 31 * minute);
  assert.deepEqual(original.map(l => l.uses), [0, 2, 1, 1]);
  assert.deepEqual(edited.map(l => l.uses), [0, 3, 1, 1]);
  assert.equal(edited[1].unit, 2_000_000);
  assert.equal(edited[1].checkedAt, now);
  edited[0] = { ...edited[0], automatic: true };
  assert.equal(setDuration(edited, 31 * minute)[0].uses, 1);
});

test('missing quotes and counts propagate to history, spot and goal totals, explicit zero and free do not', () => {
  const banked = 60 * minute;
  for (const supply of [line('simple', banked), line('hp')]) {
    const draft = { ...loot, banked, supplies: [supply] };
    assert.equal(unpricedLoot(draft), false);
    assert.ok(unpriced(draft));
    const saved = saveSession({ ...initial, draft }, now);
    assert.ok(summarize(saved).partial);
    assert.ok(bySpot(saved.history)[0].partial);
    assert.equal(profit(saved.history[0]), gross(loot));
    assert.equal(unpriced({ ...draft, supplies: [{ ...supply, automatic: false, uses: 0 }] }), false);
  }
  const free: Supply = { ...line('simple', banked), source: 'free', unit: 0 };
  assert.deepEqual(supplyTotals([free]), { total: 0, partial: false });
  assert.equal(recall([free], 70 * minute)[0].unit, 0);
});

test('replacement removes the old charge and duplicate selection cannot charge twice', () => {
  const ms = 60 * minute;
  const replaced = addSupply(setup(ms), itemFor('harmony')!, ms);
  assert.deepEqual(replaced.map(l => l.key), ['simple', 'courage', 'luck-5', 'harmony']);
  assert.deepEqual(supplyTotals(replaced), { total: 65_500_000, partial: true });
  assert.deepEqual(addSupply(replaced, itemFor('harmony')!, ms), replaced);
});

test('potions count actual uses, reusable potions have no purchase cost and custom charges stay separate', () => {
  const ms = 75 * minute;
  const custom: Supply = { key: 'custom-1', name: 'Consumable', automatic: false, source: 'manual', unit: 300, uses: 4 };
  const supplies = [{ ...line('hp'), uses: 200 }, line('ornette'), custom];
  assert.ok(validSupplies(supplies, ms));
  assert.deepEqual(supplyTotals(setDuration(supplies, ms)), { total: 251_200, partial: false });
  assert.deepEqual(recall(supplies, ms).map(l => [l.uses, l.unit]), [[null, 1250], [0, 0], [null, 300]]);
  assert.ok(!validSupplies([{ ...line('ornette'), source: 'manual', unit: 1 }], ms));
});

test('presets keep personal unit prices, refresh vendor data, discard old quotes and reset run-only counts', () => {
  const lines = [...setup(50 * minute), { ...line('hp'), uses: 30, unit: 100 }];
  lines[0] = { ...lines[0], automatic: false, uses: 0 };
  const first = makePreset(1, 'Usual', lines);
  const other = makePreset(3, 'Extra', lines);
  const applied = recall(first.lines, 45 * minute);
  assert.deepEqual(applied.map(l => [l.uses, l.unit]), [[1, 500_000], [3, null], [3, null], [1, 50_000_000], [null, 1250]]);
  assert.deepEqual(recall(lines, 45 * minute), applied);
  assert.ok(applied.every(l => l.checkedAt === undefined));
  applied[0].unit = 1;
  other.lines[0].unit = 2;
  assert.equal(first.lines[0].unit, 500_000);
  assert.equal(lines[0].uses, 0);
  assert.equal(lines[1].source, 'market');
});

test('legacy expenses, losses and purchases reconcile exactly once across sessions and goals', () => {
  const old = { ...loot, banked: 60 * minute, costs: 25_000_000 };
  const previous = saveSession({ ...initial, draft: old, opening: 100_000_000 }, now - 60 * minute);
  const draft = { ...initial.draft, banked: 30 * minute, costs: 500_000, supplies: setup(30 * minute) };
  const saved = saveSession({ ...previous, draft }, now);
  const summary = summarize(saved);
  assert.equal(summary.latest?.net, -65_000_000);
  assert.equal(summary.totalNet, 410_000_000);
  assert.equal(summary.saved, 510_000_000);
  assert.equal(summary.silverPerHour, 273_333_333);
  assert.equal(bySpot(saved.history)[0].perHour, summary.silverPerHour);
  assert.equal(profit(saved.draft), 0);
  assert.equal(hasDraft(saved.draft), false);
});

test('regional backups restore legacy expenses alongside saved, preset and draft lines at full precision', t => {
  const store = new Map<string, string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true, value: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    },
  });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  const banked = 20 * minute + 1;
  const legacy = { ...initial, draft: { ...loot, banked, costs: 100 } };
  const buffs = { ...dropDefaults, scroll:2, manualRate:320.5, manualAmount:0 };
  const draft = { ...legacy.draft, supplies: setup(banked), buffs };
  const presets = [1, 2, 3].map(slot => makePreset(slot, 'Set ' + slot, draft.supplies));
  const saved = saveSession({ ...initial, draft, presets, plan:{ spot:draft.spotId, setup:buffs } }, now);
  const eu = { ...saved, draft: { ...draft, supplies: recall(presets[0].lines, banked) } };
  writeStored('grind.eu', eu);
  writeStored('grind.na', legacy);
  const immortal = { ...line('immortal-harmony-edania', banked), source: 'market' as const,
    checkedAt: now, unit: 191_000_000 };
  const party = saveSession({ ...initial, draft: { ...draft, supplies: [immortal] },
    presets: [makePreset(1, 'Edania', [immortal])] }, now);
  writeStored('grind.kr', party);
  const backup = makeBackup(validators);
  store.clear();
  restoreBackup(backup, validators);
  const restored = readStored('grind.eu', initial, validProfile);
  assert.deepEqual(restored, eu);
  assert.equal(restored.history[0].buffs?.manualRate, 320.5);
  assert.equal(restored.history[0].buffs?.manualAmount, 0);
  assert.equal(restored.history[0].durationMs, banked);
  assert.equal(summarize(restored).totalNet, 435_499_900);
  assert.deepEqual(readStored('grind.na', initial, validProfile), legacy);
  const imported = readStored('grind.kr', initial, validProfile);
  const receipt = imported.history[0].supplies!;
  assert.deepEqual(supplyTotals(receipt), { total: 382_000_000, partial: false });
  for (const lines of [receipt, imported.presets![0].lines]) {
    assert.deepEqual(recall(lines, 20 * minute), [line('immortal-harmony-edania', 20 * minute)]);
    assert.equal(recall(lines, 20 * minute)[0].uses, 1);
    assert.equal(recall(lines, banked)[0].uses, 2);
  }
  assert.deepEqual(receipt, [immortal]);
  const broken = JSON.parse(backup);
  broken.data['grind.eu'].plan.setup.manualRate = 500.5;
  assert.throws(() => restoreBackup(JSON.stringify(broken), validators), /Invalid/);
  broken.data['grind.eu'].plan.setup.manualRate = 320.5;
  broken.data['grind.eu'].history[0].supplies[1].uses = 1;
  assert.throws(() => restoreBackup(JSON.stringify(broken), validators), /Invalid/);
  assert.deepEqual(readStored('grind.eu', initial, validProfile), eu);
});

test('reject malformed backups and prevent saving inconsistent coverage, duplicate charges or unsafe totals', () => {
  const banked = 30 * minute;
  const supplies = setup(banked);
  const base = supplies[1];
  for (const change of [
    { name: ' ' }, { name: 'a'.repeat(81) }, { key: 'unknown' }, { minutes: 0 }, { minutes: 20.5 },
    { uses: -1 }, { uses: 1 }, { uses: 2.5 }, { uses: null }, { automatic: 'true' },
    { unit: 1_000_000_001 }, { unit: 0 }, { unit: -1 }, { unit: null }, { unit: 1.5 },
    { checkedAt: -1 }, { checkedAt: undefined }, { source: 'other' }, { source: 'free' },
  ]) assert.equal(validSupplies([{ ...base, ...change }], banked), false, JSON.stringify(change));
  const large = Array.from({ length: 10 }, (_, i) => ({
    key: 'custom-' + i, name: 'Custom', automatic: false, uses: 1_000_000, unit: 1_000_000_000, source: 'manual',
  }));
  const draft = { ...loot, banked, supplies };
  const saved = saveSession({ ...initial, draft }, now);
  for (const bad of [null, {}, [null], [base, base], [base, line('harmony', banked)], large]) {
    assert.equal(validProfile({ ...initial, draft: { ...draft, supplies: bad } }), false);
    assert.equal(validProfile({ ...saved, history: [{ ...saved.history[0], supplies: bad }] }), false);
  }
  const preset = makePreset(1, 'Usual', supplies);
  for (const presets of [
    [preset, preset], [{}], [null], [{ ...preset, slot: 4 }], [{ ...preset, slot: 0 }],
    [{ ...preset, name: 'a'.repeat(33) }], [{ ...preset, lines: [null] }],
  ]) assert.equal(validProfile({ ...saved, presets }), false);
  const stale = { ...initial, draft: { ...draft, banked: 61 * minute } };
  assert.equal(saveSession(stale, now), stale);
});
