import test from 'node:test';
import assert from 'node:assert/strict';
import type { Listing } from '../../shared/market';
import { blank, budgetGap, editPiece, empty, initial, levels, maxCost, preset, priceEdit, revise, saveBuild, slots, totals } from '../../src/gear/model';
import { applyQuote, armorTier, gearContext, gearGoal, gearOffer, gearQuote, gearSearch } from '../../src/gear/quote';
import { validators } from '../../src/gear/validation';
import { parseBackup } from '../../src/lib/storage';

const params = (href: string) => new URLSearchParams(href.split('?')[1]);

function fixture(slot = 3, sid = 3, name?: string) {
  const draft = blank();
  draft.pieces[slot] = preset(slots[slot], sid);
  if (name) draft.pieces[slot].name = name;
  const item: Listing = {
    id: 719897 + slot - 3, name: slots[slot].item!, sid, minEnhance: sid, maxEnhance: sid,
    basePrice: 22_200_000_000, currentStock: 1, totalTrades: 1, priceMin: 1, priceMax: 1,
    lastSoldPrice: 1, lastSoldTime: 1,
  };
  return { draft, item, query: params(gearSearch('eu', slot, draft.pieces[slot].name)) };
}

test('the 24 verified armor listings round trip, including explicit Base SID zero', () => {
  for (const slot of [3, 4, 5, 6]) for (let sid = 0; sid <= 5; sid++) {
    const { draft, item, query } = fixture(slot, sid);
    assert.equal(armorTier(item), levels[sid]);
    const href = gearQuote(query, 'eu', draft, item);
    assert.ok(href);
    const offer = gearOffer(params(href), 'eu', draft);
    assert.equal(offer?.slot, slot);
    assert.equal(offer?.sid, sid);
    assert.equal(offer?.id, item.id);
    assert.equal(offer?.manual, false);
    assert.equal(offer?.price, item.basePrice);
    assert.equal(draft.pieces[slot].cost, 0);
    query.delete('sid');
    assert.equal(gearQuote(query, 'eu', draft, item), null);
  }
});

test('a pending goal follows the current priced draft, including a change back to the same amount', () => {
  const { draft, query, item } = fixture();
  const priced = applyQuote(params(gearQuote(query, 'eu', draft, item)!), 'eu', draft);
  const proposal = new URLSearchParams('from=gear&region=eu&goal=22200000000&rev=' + priced.revision);
  assert.equal(gearGoal(proposal, 'eu', priced), item.basePrice);
  assert.equal(gearGoal(proposal, 'na', priced), 0);
  assert.equal(gearGoal(proposal, 'eu', revise(priced, { name: 'Another plan' })), 0);
  const pending = structuredClone(priced);
  pending.pieces[3] = editPiece(pending.pieces[3], preset(slots[3], 4));
  assert.equal(gearGoal(proposal, 'eu', pending), 0);
  proposal.delete('rev');
  assert.equal(gearGoal(proposal, 'eu', priced), 0);
  draft.pieces[3].cost = item.basePrice;
  assert.equal(gearGoal(proposal, 'eu', draft), item.basePrice);
  proposal.append('goal', String(item.basePrice));
  assert.equal(gearGoal(proposal, 'eu', draft), 0);
});

test('browsing another listing preserves a route back, without offering or accepting its price', () => {
  const { draft, item, query } = fixture();
  for (const other of [fixture(3, 2).item, fixture(4).item]) {
    const browse = new URLSearchParams(query);
    browse.set('id', String(other.id));
    browse.set('sid', String(other.sid));
    assert.equal(gearQuote(browse, 'eu', draft, other), null);
    const context = gearContext(browse, 'eu', draft);
    assert.equal(context?.requested, '#/market?' + query);
    browse.set('name', other.name + ' (+' + other.sid + ')');
    browse.set('price', String(other.basePrice));
    assert.equal(applyQuote(browse, 'eu', draft), draft);
  }
  for (const bad of [{ minEnhance: 2 }, { maxEnhance: 4 }, { name: "Dahn's Gloves" }, { id: 719899 }]) {
    assert.equal(armorTier({ ...item, ...bad }), undefined);
    assert.equal(gearQuote(query, 'eu', draft, { ...item, ...bad }), null);
  }
});

test('raw links reject missing, duplicate, noncanonical and mismatched fields at both ends', () => {
  const { draft, item, query } = fixture();
  const offer = params(gearQuote(query, 'eu', draft, item)!);
  const invalid = {
    id: ['719898', '719897.0', '0719897'], sid: ['2', '+3', '03', '3.0', '3e0', ' ', '0x3', '-1', '99'],
    piece: ["DUO Labreska's Helmet"], slot: ['4', '03'], region: ['na'], rev: ['1', '00'],
    name: ["Labreska's Helmet (+2)", "Fallen God's Armor (+3)", ' '], price: ['-1', '1e3', '0', '50000000000001'],
  };
  for (const [key, values] of Object.entries(invalid)) {
    for (const value of [...values, null, 'duplicate']) {
      const bad = new URLSearchParams(offer);
      if (value === 'duplicate') bad.append(key, bad.get(key)!);
      else if (value === null) bad.delete(key);
      else bad.set(key, value);
      assert.equal(gearOffer(bad, 'eu', draft), null, key + ' ' + value);
      if (query.has(key)) {
        bad.delete('name');
        bad.delete('price');
        assert.equal(gearQuote(bad, 'eu', draft, item), null, key + ' ' + value);
      }
    }
  }
  const edited = revise(draft, { name: 'Other plan' });
  assert.equal(gearQuote(query, 'eu', edited, item), null);
  assert.equal(applyQuote(offer, 'eu', edited), edited);
  assert.equal(gearQuote(query, 'na', draft, item), null);
  assert.equal(applyQuote(offer, 'na', draft), draft);
});

test('typing known armor cannot unlock custom pricing even for unsupported tiers', () => {
  for (const name of ["   tri: LABRESKA'S   HELMET  ", '+3 Labreskas Helmet', "Labreska's Helmet (+3)"]) {
    const { draft, item, query } = fixture(3, 3, name);
    assert.ok(gearQuote(query, 'eu', draft, item));
    assert.equal(gearContext(query, 'eu', draft)?.manual, false);
    query.set('sid', '2');
    assert.equal(gearQuote(query, 'eu', draft, fixture(3, 2).item), null);
  }
  for (const name of ["HEX Labreska's Helmet", "Labreska's Helmet", "TRI Fallen God's Armor"]) {
    const { draft, item, query } = fixture(3, 3, name);
    query.delete('q');
    query.set('id', String(item.id));
    query.set('sid', '3');
    assert.equal(gearContext(query, 'eu', draft)?.manual, false);
    assert.equal(gearQuote(query, 'eu', draft, item), null);
  }
  const { draft, query, item } = fixture(3, 3, 'Custom helmet');
  query.delete('q');
  query.set('id', String(item.id));
  query.set('sid', '3');
  const manual = params(gearQuote(query, 'eu', draft, item)!);
  assert.equal(gearOffer(manual, 'eu', draft)?.manual, true);
});

test('editing a quoted piece suspends the entire budget until repriced or marked owned', () => {
  const { draft, query, item } = fixture();
  draft.name = 'Saved';
  draft.pieces[4].cost = 123;
  const offer = params(gearQuote(query, 'eu', draft, item)!);
  const priced = applyQuote(offer, 'eu', draft);
  const piece = priced.pieces[3];
  assert.equal(applyQuote(offer, 'eu', priced), priced);
  assert.equal(totals(priced).cost, item.basePrice + 123);
  assert.equal(editPiece(piece, { dp: 104 }).cost, item.basePrice);
  assert.deepEqual(editPiece(piece, null), empty);
  const plans = saveBuild({ ...initial, draft: priced });
  for (const changes of [{ name: 'Custom' }, preset(slots[3], 4)]) {
    const pending = editPiece(piece, changes);
    priced.pieces[3] = pending;
    assert.equal(pending.cost, 0);
    assert.equal(totals(priced).cost, null);
    assert.equal(budgetGap(totals(priced).cost, 100, 50), null);
    assert.deepEqual(totals(priced).missing, [3]);
    const backup = () => parseBackup(JSON.stringify({ app: 'ChronicallyCronline', version: 1,
      data: { 'gear.eu': plans } }), validators);
    assert.doesNotThrow(backup);
    assert.equal(validators['gear.na'](plans), false);
    assert.equal(totals(plans.builds[0]).cost, item.basePrice + 123);
    for (const cost of [0, 100]) {
      priced.pieces[3] = editPiece(pending, { cost });
      assert.equal(totals(priced).cost, cost + 123);
      const manual = editPiece(piece, { cost });
      assert.equal(editPiece(manual, changes).cost, cost);
      assert.equal(editPiece(manual, changes).market, undefined);
    }
  }
  assert.equal(editPiece({ ...empty, cost: 456 }, preset(slots[3], 4)).cost, 456);
  plans.builds[0].pieces[3].name = "DUO Labreska's Helmet";
  assert.equal(validators['gear.eu'](plans), false);
});

test('invalid manual price edits cannot clear a pending quote or enable a partial budget', () => {
  const { draft, query, item } = fixture();
  draft.pieces[4].cost = 123;
  const priced = applyQuote(params(gearQuote(query, 'eu', draft, item)!), 'eu', draft);
  const piece = priced.pieces[3];
  for (const before of [piece, editPiece(piece, { name: 'New helmet' }), editPiece(piece, { cost: 456 })]) {
    for (const raw of ['', '-1', '-0', '0.5', '12.3', '  ', '1e3', String(maxCost + 1)]) {
      priced.pieces[3] = editPiece(before, priceEdit(raw));
      assert.equal(totals(priced).cost, null, raw);
      assert.equal(priced.pieces[3].market, 'reprice');
    }
    for (const cost of [0, 789, maxCost]) {
      priced.pieces[3] = editPiece(before, priceEdit(String(cost)));
      assert.equal(totals(priced).cost, cost + 123);
      assert.equal(priced.pieces[3].market, undefined);
    }
  }
});
