import test from 'node:test';
import assert from 'node:assert/strict';
import { attack, defense } from '../../src/gear/brackets';
import { budgetGap, blank, initial, pieceSheetStats, preset, saveBuild, sheetBreakdown, slots, totals, weaponApRange } from '../../src/gear/model';
import { equipmentById } from '../../src/gear/catalog';
import { equip } from '../../src/gear/equipment';
import { validPlans, validators } from '../../src/gear/validation';
import { parseBackup } from '../../src/lib/storage';
import { gearContext, gearDestination, gearOffer, gearSearch } from '../../src/gear/quote';

test('a linked budget price targets only the original piece in its regional draft', () => {
  const draft = blank();
  const piece = draft.pieces[3] = preset(slots[3], 3);
  const query = new URLSearchParams(gearSearch('eu', 3, piece.name).split('?')[1]);
  assert.equal(query.get('id'), '719897');
  assert.equal(query.get('sid'), '3');
  assert.match(gearSearch('eu', 0, 'TET Kzarka Longsword'), /q=Kzarka\+Longsword/);
  assert.match(gearDestination('eu', 0, 'PEN Sovereign Longsword')!.href, /enhance/);
  assert.equal(gearDestination('eu', 8, 'PEN Kharazad Belt'), null);
  assert.equal(gearContext(query, 'eu', draft)?.label, 'Helmet');
  assert.equal(gearContext(query, 'na', draft), null);
  query.set('price', '14200000000');
  query.set('name', "Labreska's Helmet (+3)");
  assert.equal(gearOffer(query, 'eu', draft)?.price, 14200000000);
  assert.equal(gearOffer(query, 'na', draft), null);
  assert.equal(piece.cost, 0);
  for (const price of ['0', '-1', '123.5', 'Infinity', '50000000000001']) {
    query.set('price', price);
    assert.equal(gearOffer(query, 'eu', draft), null);
  }
  query.set('price', '14200000000');
  draft.pieces[3] = preset(slots[3], 4);
  assert.equal(gearOffer(query, 'eu', draft), null);
});

test('displayed AP, monster and flat/percentage DR change independently', () => {
  assert.deepEqual(attack(260), { bonus: 83, next: [261, 101], monster: 0 });
  assert.equal(attack(261).bonus, 101);
  assert.equal(attack(309).monster, 0);
  assert.equal(attack(310).monster, 8);
  assert.equal(attack(400).monster, 728);
  assert.equal(attack(401).monster, 744);
  assert.equal(attack(450).monster, 1528);
  assert.equal(attack(450).bonus, 297);
  assert.equal(attack(451).bonus, null);
  assert.deepEqual(defense(350), { bonus: 63, next: [351, 64], rate: { bonus: 21, next: [353, 22] } });
  assert.equal(defense(401).rate.bonus, 30);
  assert.equal(defense(531).bonus, 101);
  assert.equal(defense(532).bonus, null);
});

test('both hands get common AP but never the opposite weapon or hidden stats', () => {
  const draft = blank();
  draft.pieces[0] = preset(slots[0], 5);
  draft.pieces[1] = preset(slots[1], 6);
  draft.pieces[2] = preset(slots[2], 7);
  draft.pieces[3] = preset(slots[3], 2);
  draft.pieces[7] = preset(slots[7], 10);
  draft.pieces[14].monster = 6;
  draft.pieces[17].all = 14;
  draft.ap = draft.aap = 17;
  const result = totals(draft);
  assert.equal(result.ap, 260);
  assert.equal(result.aap, 262);
  assert.equal(result.dp, 122);
  assert.equal(result.main.bonus, 83);
  assert.equal(result.awakening.bonus, 101);
  assert.equal(result.monster, 6);
  assert.equal(result.all, 14);
});

test('changing the draft never changes saved gear, duplicate names are blocked', () => {
  const draft = blank();
  draft.name = 'Knight';
  const next = saveBuild({ ...initial, draft });
  draft.pieces[0].cost = 8_000_000_000;
  draft.pieces[1].cost = 2_500_000_000;
  assert.equal(totals(next.builds[0]).cost, 0);
  assert.equal(next.compare, 'Knight');
  assert.equal(saveBuild(next), next);
  assert.deepEqual(budgetGap(totals(draft).cost, 500_000_000, 800_000_000),
    { shortfall: 10_000_000_000, hours: 12.5 });
  assert.equal(budgetGap(100, 50, -1)?.hours, null);
});

test('restore rejects malformed slots, hidden contributions and unknown comparisons', () => {
  const draft = blank();
  const plans = { ...initial, draft };
  const backup = () => parseBackup(JSON.stringify({ app: 'ChronicallyCronline', version: 1,
    data: { 'gear.console_na': plans } }), validators);
  assert.doesNotThrow(backup);
  assert.equal(validPlans({ ...plans, compare: 'missing' }), false);
  draft.pieces[0].aap = 1;
  assert.throws(backup, /Invalid/);
  draft.pieces[0].aap = 0;
  draft.pieces.pop();
  assert.throws(backup, /Invalid/);
});

test('character base, level thresholds and verified weapon ranges match guest repro without altering legacy manual sheets', () => {
  for (const [level, ap, aap, dp] of [[55, 1, 1, 1], [56, 1, 1, 2], [59, 1, 1, 2], [60, 2, 2, 2]]) {
    const draft = blank();
    draft.character = { level };
    const result = totals(draft);
    assert.deepEqual([result.ap, result.aap, result.dp], [ap, aap, dp]);
    const rows = sheetBreakdown(draft);
    assert.equal(rows.reduce((sum, r) => sum + r.ap, 0), result.ap);
    assert.equal(rows.reduce((sum, r) => sum + r.aap, 0), result.aap);
    assert.equal(rows.reduce((sum, r) => sum + r.dp, 0), result.dp);
    assert.equal(rows.some(r => r.label === 'Character base'), true);
    assert.equal(rows.some(r => r.label === `Character level (Lv. ${level})`), level >= 56);
  }

  const manual = { ...blank(), ap: 300, aap: 300, dp: 400, character: { level: 60 } };
  const manualTotals = totals(manual);
  assert.deepEqual([manualTotals.ap, manualTotals.aap, manualTotals.dp], [300, 300, 400]);
  assert.deepEqual(sheetBreakdown(manual), [{ label: 'Base stats', ap: 300, aap: 300, dp: 400 }]);

  const fresh = totals(blank());
  assert.deepEqual([fresh.ap, fresh.aap, fresh.dp], [2, 2, 2]);

  const fixture: [number, number, number][] = [
    [0, 930701, 8], [1, 747601, 6], [2, 930401, 8], [3, 930601, 3], [4, 930602, 4],
    [5, 930603, 4], [6, 930604, 3], [7, 11731, 4], [8, 12296, 4], [9, 12142, 1],
    [10, 12142, 4], [11, 11896, 2], [12, 11896, 4], [13, 768508, 0], [14, 742269, 0], [15, 742269, 0],
  ];
  const makePiece = (id: number, tier: number) => {
    const item = equipmentById(id)!;
    return equip(item, item.tiers.find(t => t.level === tier)!);
  };
  const draft = blank();
  draft.claimed = ['bartali', 'anniversary', 'kzarka', 'olvia'];
  for (const [slot, id, tier] of fixture) draft.pieces[slot] = makePiece(id, tier);

  assert.equal(draft.pieces[0].ap, 153);
  assert.equal(draft.pieces[1].aap, 149);
  assert.deepEqual(weaponApRange(draft.pieces[0]), [149, 156]);
  assert.deepEqual(weaponApRange(draft.pieces[1]), [143, 154]);
  assert.deepEqual(weaponApRange(draft.pieces[2]), [55, 57]);
  assert.deepEqual(pieceSheetStats(0, draft.pieces[0]), { ap: 152, aap: 0, dp: 0 });
  assert.deepEqual(pieceSheetStats(1, draft.pieces[1]), { ap: 0, aap: 148, dp: 0 });
  assert.equal(validPlans({ ...initial, draft }), true);

  const geared = totals(draft);
  assert.deepEqual([geared.ap, geared.aap, geared.dp], [393, 389, 470]);
  assert.equal(Math.floor((geared.ap + geared.aap) / 2) + geared.dp, 861);
  const breakdown = sheetBreakdown(draft);
  assert.equal(breakdown.reduce((sum, r) => sum + r.ap, 0), 393);
  assert.equal(breakdown.reduce((sum, r) => sum + r.aap, 0), 389);
  assert.equal(breakdown.reduce((sum, r) => sum + r.dp, 0), 470);

  const withoutArtifacts = { ...draft, pieces: draft.pieces.map((p, i) => i >= 14 ? { ...blank().pieces[i] } : p) };
  assert.deepEqual([totals(withoutArtifacts).ap, totals(withoutArtifacts).aap, totals(withoutArtifacts).dp], [393, 389, 470]);

  for (const [slot, id, tier, range, expected] of [
    [0, 10010, 8, [43, 47], 286],
    [0, 10010, 20, [122, 126], 365],
    [0, 715001, 20, [131, 137], 375],
    [1, 14702, 20, [122, 131], 367],
    [1, 731101, 20, [131, 142], 377],
  ] as const) {
    const swapped = { ...draft, pieces: draft.pieces.map((p, i) => i === slot ? makePiece(id, tier) : p) };
    assert.deepEqual(weaponApRange(swapped.pieces[slot]), range);
    assert.equal(slot === 0 ? totals(swapped).ap : totals(swapped).aap, expected);
  }

  for (const [slot, id, tier, range, effective] of [
    [0, 747201, 0, [133, 140], 136],
    [0, 747201, 10, [150, 157], 153],
    [0, 930701, 0, [136, 143], 139],
    [0, 930701, 10, [153, 160], 156],
    [1, 747401, 0, [131, 142], 136],
    [1, 747401, 10, [148, 159], 153],
    [1, 747601, 0, [134, 145], 139],
    [1, 747601, 10, [151, 162], 156],
    [2, 930001, 0, [47, 49], 48],
    [2, 930001, 10, [57, 59], 58],
    [2, 930401, 0, [47, 49], 48],
    [2, 930401, 10, [57, 59], 58],
    [0, 695113, 25, [132, 136], 134],
    [1, 695148, 25, [132, 141], 136],
    [2, 695126, 25, [33, 35], 34],
    [0, 930720, 8, [149, 156], 152],
    [1, 747625, 6, [143, 154], 148],
    [2, 930418, 8, [55, 57], 56],
    [1, 933210, 20, [120, 131], 125],
  ] as const) {
    const p = makePiece(id, tier);
    assert.deepEqual(weaponApRange(p), range);
    const s = pieceSheetStats(slot, p);
    assert.equal(slot === 1 ? s.aap : s.ap, effective);
  }
  assert.equal(weaponApRange(makePiece(690004, 20)), undefined);
  assert.equal(weaponApRange(makePiece(748001, 20)), undefined);
});
