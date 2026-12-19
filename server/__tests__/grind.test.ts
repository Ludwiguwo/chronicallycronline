import { readQuotes, unitProceeds } from '../../src/grind/quotes';
import { readFileSync } from 'node:fs';
import { benchmark, drops } from '../../src/grind/rates';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  bySpot, saveSession, needsDuration, fresh, initial, profit, rate, summarize, validProfile,
} from '../../src/grind/model';
import { SPOTS, filterSpots } from '../../src/grind/spots';
import { validators } from '../../src/grind/validation';

test('legacy drafts keep only banked time and must confirm duration before saving', t => {
  t.mock.timers.enable({ apis: ['Date'], now: 5_000_000 });
  for (const banked of [0, 600_000]) {
    const draft = { ...initial.draft, started: 1000, banked, trash: 180, costs: 1000, notes: 'old draft' };
    const profile = JSON.parse(JSON.stringify({ ...initial, draft }));
    assert.ok(validators['grind.eu'](profile));
    const summary = summarize(profile);
    t.mock.timers.tick(895_000_000);
    assert.deepEqual(summary, summarize(profile));
    assert.ok(summary.hasDraft && summary.draftNeedsDuration);
    assert.equal(summary.elapsedMs, banked);
    assert.equal(saveSession(profile, 900_000_000), profile);
    const confirmed = { ...draft, started: null, banked: banked || 1_800_000 };
    const saved = saveSession({ ...profile, draft: confirmed }, 900_000_000);
    assert.equal(saved.history[0].durationMs, confirmed.banked);
    assert.equal(profit(saved.history[0]), profit(draft));
    assert.equal(saved.history[0].notes, draft.notes);
    assert.equal(profile.history.length, 0);
  }
});

test('manual draft requires duration and saves that exact duration once', () => {
  const draft = { ...initial.draft, trash: 100 };
  assert.ok(needsDuration(draft));
  assert.ok(summarize({ ...initial, draft }).draftNeedsDuration);
  assert.equal(saveSession({ ...initial, draft }, 12_345).history.length, 0);
  draft.banked = 1_230_000;
  const saved = saveSession({ ...initial, draft }, 12_345);
  assert.equal(saved.history[0].durationMs, 1_230_000);
  assert.equal(saveSession(saved, 12_350).history.length, 1);
});

test('half-hour session reconciles vendor loot, net market drops and expenses with the dashboard', () => {
  const draft = {
    ...initial.draft, banked: 1_800_000, trash: 10000, price: 18000,
    drops: [{ item: 'Black Stone', quantity: 1000, unitNet: 300000 }],
    extra: 20_000_000, costs: 50_000_000,
  };
  const profile = saveSession({ ...initial, draft, goal: 600_000_000, opening: 100_000_000 }, 1_801_000);
  assert.ok(validProfile(profile));
  assert.equal(profit(profile.history[0]), 450_000_000);
  assert.deepEqual(summarize(profile), {
    spot: SPOTS[0].name, hasDraft: false, draftNeedsDuration: false, elapsedMs: 0, sessions: 1, totalNet: 450_000_000,
    silverPerHour: 900_000_000, goal: 600_000_000, saved: 550_000_000, partial: false,
    latest: { spot: SPOTS[0].name, net: 450_000_000, durationMs: 1_800_000 },
  });
  assert.equal(profile.draft.price, 18000);
  assert.equal(profit(profile.draft), 0);
  assert.equal(saveSession(profile, 2_000_000), profile);
});

test('unpriced lines mark saved and per-zone rates until repriced without changing the saved duration', () => {
  const draft = { ...initial.draft, banked: 1_800_000, price: 18_500, trash: 10_000, costs: 10_000_000,
    drops: [{ item: 'Shard of the Furious Night', quantity: 2, unitNet: 0 }] };
  const p = saveSession({ ...initial, draft }, 2_000_000);
  assert.equal(summarize(p).silverPerHour, 350_000_000);
  assert.ok(bySpot(p.history)[0].partial);
  p.history[0].drops[0].unitNet = 10_055_500;
  assert.equal(summarize(p).partial, false);
  assert.equal(bySpot(p.history)[0].perHour, 390_222_000);
  p.history[0].price = 0;
  assert.ok(summarize(p).partial);
  p.history[0].trash = 0;
  assert.equal(bySpot(p.history)[0].partial, false);
});

test('averages weight time across unequal runs and include losing sessions', () => {
  let profile = initial;
  for (const [spot, hours, extra, costs] of [[0, 1, 100, 0], [0, 3, 500, 0], [1, 1, 0, 50]]) {
    profile = saveSession({ ...profile, draft: { ...fresh(SPOTS[spot]), banked: hours * 3600000, extra, costs } }, 20000000);
  }
  assert.equal(summarize(profile).silverPerHour, 110);
  assert.deepEqual(bySpot(profile.history).map(s => [s.count, s.perHour]), [[2, 150], [1, -50]]);
  assert.equal(rate(10, 0), null);
});

test('spot selection combines sheet filters, territory and insensitive text, excluding unknown DP', () => {
  const filtered = filterSpots(SPOTS, 'eLvIa', 'Serendia', 260, 340);
  assert.ok(filtered.some(s => s.name.startsWith('Orc Camp')));
  assert.ok(filtered.every(s => s.area === 'Serendia' && s.ap <= 260 && s.dp && s.dp <= 340));
  assert.deepEqual(filterSpots(SPOTS, 'Gyfin', '', 360, 500).map(s => s.id), ['gyfin-rhasia-temple-upper']);
  assert.deepEqual(filterSpots(SPOTS, 'Gyfin', '', 360, 0).map(s => s.id),
    ['gyfin-rhasia-temple-underground', 'gyfin-rhasia-temple-upper']);
  assert.equal(new Set(SPOTS.map(s => s.id)).size, SPOTS.length);
});

test('regional backups reject invalid legacy timestamps, unknown spots, malformed drops and duplicate IDs', () => {
  const spot = { ...SPOTS[0], id: 'custom-1' };
  const profile = { ...initial, custom: [spot], draft: fresh(spot) };
  assert.ok(validators['grind.console_na'](profile));
  assert.ok(!validators['grind.eu']({ ...profile, custom: [] }));
  assert.ok(!validProfile({ ...profile, custom: [spot, spot] }));
  for (const patch of [{ started: -1 }, { banked: Infinity }, { price: '5' }, { drops: [null] }]) {
    assert.ok(!validProfile({ ...profile, draft: { ...profile.draft, ...patch } }));
  }
  assert.ok(!validProfile({ ...profile, history: [{ ...profile.draft, durationMs: 0 }] }));
});

test('drop search resolves the correct variant and compatible rates without using vendor silver as income', () => {
  const match = filterSpots(SPOTS, 'shard of the FURIOUS', 'Serendia', 260, 340);
  assert.deepEqual(match.map(s => s.id), ['orc-camp-elvia', 'castle-ruins-elvia']);
  const [orc] = match;
  const ref = benchmark(orc.id)!;
  assert.equal(ref.slug, 'orc-camp');
  assert.equal(ref.silver, 559870000);
  assert.ok(ref.silver > ref.trash * orc.price);
  assert.equal(profit(fresh(orc)), 0);
  assert.deepEqual(filterSpots(SPOTS, "dehkia's fragment", 'Valencia', 310, 400)
    .map(s => s.id), ['roud-sulfur-mine-dehkia', 'aakman-temple-dehkia',
      'hystria-ruins-dehkia', 'pila-ku-jail-dehkia']);
});

test('zone records have distinct source variants and intact local drop files, with no stale rework estimates', () => {
  const slugs = new Set<string>();
  const missing = new Set([
    'gyfin-rhasia-temple-underground', 'jade-starlight-forest', 'honglim-base', 'orzekea-elvia',
    'eretheas-limbo', 'navarn-steppe', 'shultz-guard', 'winter-tree-fossil-normal',
    'abandoned-iron-mine', 'bumblin-buccaneers', 'canyon-of-corruption', 'catfishman-camp',
    'cyclops-land', 'elric-shrine', 'hasrah-cliff', 'helms-post', 'hexe-sanctuary',
    'manes-hideout', 'mansha-forest', 'north-kaia-mountain', 'pirate-island', 'rhutum-outstation',
    'sausan-garrison', 'soldiers-cemetery', 'wandering-rogue-den',
  ]);
  for (const zone of SPOTS) {
    const ref = benchmark(zone.id);
    if (!ref) assert.ok(missing.delete(zone.id), zone.name);
    else {
      assert.ok(!slugs.has(ref.slug));
      slugs.add(ref.slug);
      assert.ok(ref.silver > 0 && ref.trash > 0);
      assert.equal(ref.source === 'Garmoth Average', !!ref.hours);
    }
    const items = drops(zone.id);
    assert.ok(items.length > 0 && new Set(items.map(item => item.id)).size === items.length);
    for (const { id, name } of items) {
      assert.ok(name && filterSpots([zone], name, '', 0, 0).length === 1);
      const image = readFileSync(new URL('../../public/bdo/grind/' + id + '.png', import.meta.url));
      assert.equal(image.toString('ascii', 1, 4), 'PNG');
    }
  }
  assert.equal(missing.size, 0);
  assert.equal(benchmark('custom-234'), undefined);
  assert.deepEqual(drops('custom-234'), []);
});

test('new item IDs survive regional backup alongside older, text-only drops', () => {
  const drops = [{ id: 721003, item: 'Caphras Stone', quantity: 3, unitNet: 650000 },
    { item: 'Vendor', quantity: 2, unitNet: 100 }];
  const profile = saveSession({ ...initial, draft: { ...initial.draft, drops, banked: 3600000 } }, 5000000);
  const restored = JSON.parse(JSON.stringify(profile));
  assert.ok(validProfile(restored));
  assert.equal(summarize(restored).silverPerHour, 1950200);
  restored.history[0].drops[0].sid = 19;
  assert.ok(validProfile(restored));
  restored.history[0].drops[0].sid = 100;
  assert.ok(!validProfile(restored));
  delete restored.history[0].drops[0].sid;
  restored.history[0].drops[0].id = '../custom';
  assert.ok(!validProfile(restored));
});

test('market loot accepts only regional base tiers and applies stored sale bonuses exactly once', () => {
  const snapshot = { region: 'eu', stale: true, fetchedAt: Date.now(), variants: [
    { id: 8145, sid: 0, basePrice: 11900000 },
    { id: 8145, sid: 1, basePrice: 50000000 },
    { id: 16001, sid: 0, basePrice: 0 },
    { id: 8135, sid: 0, basePrice: -1 },
    { id: 721003, sid: 0, basePrice: 800000 },
  ] };
  const ids = [8145, 16001, 8135];
  assert.equal(readQuotes(snapshot, 'na', ids), null);
  assert.equal(readQuotes({ ...snapshot, fetchedAt: 'bad' }, 'eu', ids), null);
  const batch = readQuotes(snapshot, 'eu', ids)!;
  assert.ok(batch.stale);
  assert.equal(batch.prices.get(16001), 0);
  assert.equal(batch.prices.has(8135), false);
  assert.equal(batch.prices.has(721003), false);
  const bonus = { valuePack: true, ring: false, extra: 0 };
  assert.equal(unitProceeds(batch.prices.get(16001), bonus), undefined);
  const unitNet = unitProceeds(batch.prices.get(8145), bonus)!;
  const draft = { ...initial.draft, banked: 3600000, drops: [{ item: 'Shard', quantity: 2, unitNet }] };
  assert.equal(profit(saveSession({ ...initial, draft }, 5000000).history[0]), 20111000);
  assert.equal(unitProceeds(1000000, { valuePack: false, ring: true, extra: 5 }), 715000);
});
