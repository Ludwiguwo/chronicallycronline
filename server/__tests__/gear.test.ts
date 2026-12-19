import test from 'node:test';
import assert from 'node:assert/strict';
import { attack, defense } from '../../src/gear/brackets';
import { budgetGap, blank, initial, preset, saveBuild, slots, totals } from '../../src/gear/model';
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
