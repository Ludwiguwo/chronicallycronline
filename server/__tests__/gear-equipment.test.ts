import test from 'node:test';
import assert from 'node:assert/strict';
import type { Listing } from '../../shared/market';
import { equipment, equipmentFor } from '../../src/gear/catalog';
import { changeClass, equip, exchangeFor, handoff, ingredients, resolve } from '../../src/gear/equipment';
import { estimateOffer, linkBuild } from '../../src/gear/estimates';
import index from '../../src/gear/identity.json';
import { identified, validSelection } from '../../src/gear/identity';
import { blank, editPiece, initial, saveBuild, totals, type Piece } from '../../src/gear/model';
import { priceFor, type Prices } from '../../src/gear/prices';
import { applyQuote, gearQuote, gearSearch } from '../../src/gear/quote';
import { validPlans, validators } from '../../src/gear/validation';
import { parseBackup } from '../../src/lib/storage';
import { candidates, preview, priceChanges, rank, type Goal } from '../../src/gear/routes';

function piece(name: string, level = 0, caphras = 0, cost = 0) {
  const item = equipment.find(i => i.name === name)!;
  return editPiece(equip(item, item.tiers[level], caphras), { cost });
}

const listing = (id: number, name: string, sid: number, basePrice = 500): Listing => ({
  id, name, sid, basePrice, minEnhance: sid, maxEnhance: sid,
  currentStock: 1, totalTrades: 1, priceMin: 1, priceMax: 1, lastSoldPrice: 1, lastSoldTime: 1,
});
const params = (href: string) => new URLSearchParams(href.split('?')[1]);

test('the compact backup index validates all catalog selections and round trips all exact quotes', () => {
  assert.equal(Object.keys(index.items).length, equipment.length);
  const draft = blank();
  for (const item of equipment) {
    const slot = item.slots.at(-1)!;
    const slim = identified(item.id)!;
    assert.deepEqual(slim.classes, item.classes);
    assert.deepEqual(slim.labels, item.tiers.map(t => t.label));
    assert.deepEqual(slim.market, item.tiers.filter(t => t.market).map(t => t.level));
    draft.className = item.classes[0] ?? 'Warrior';
    for (const tier of item.tiers) {
      const current = draft.pieces[slot] = equip(item, tier);
      assert.ok(validSelection(current.equipment!, current, slot, draft.className), current.name);
      if (tier.caphras) {
        const cap = equip(item, tier, tier.caphras.at(-1)!.level);
        assert.ok(validSelection(cap.equipment!, cap, slot, draft.className), current.name);
      }
      if (!tier.market) continue;
      const link = gearSearch('eu', slot, current.name, 0, current.equipment);
      const row = listing(item.id, item.name, tier.level);
      const quote = gearQuote(params(link), 'eu', draft, row);
      assert.ok(quote, current.name);
      assert.equal(applyQuote(params(quote), 'eu', draft).pieces[slot].cost, 500);
      assert.equal(gearQuote(params(link), 'eu', draft, { ...row, maxEnhance: row.sid + 1 }), null);
    }
  }
});

test('class, raw level, slot, reform stats and linked listing cannot be substituted in a backup', () => {
  const draft = blank();
  draft.name = 'Fighter';
  draft.className = 'Warrior';
  const p = draft.pieces[0] = piece('Blackstar Longsword', 20);
  assert.equal(handoff('eu', resolve(p.equipment)!.item, 20), 'equipment=715001&level=20&region=eu');
  const plans = saveBuild({ ...initial, draft });
  const backup = () => parseBackup(JSON.stringify({ app: 'ChronicallyCronline', version: 1,
    data: { 'gear.eu': plans } }), validators);
  assert.doesNotThrow(backup);
  for (const other of [piece('Blackstar Greatsword', 20), piece('Sovereign Revolvers', 9),
    { ...p, monster: 999 }, { ...p, equipment: { ...p.equipment!, level: 5 } },
    { ...p, equipment: { ...p.equipment!, caphras: 1 } }, { ...p, cost: 5,
      market: { region: 'eu' as const, id: 10010, sid: 20, listing: 'Kzarka Longsword (+20)' } }]) {
    draft.pieces[0] = other;
    assert.throws(backup, /Invalid/);
  }
  assert.equal(plans.builds[0].pieces[0].name, 'PEN Blackstar Longsword');
  assert.ok(equipmentFor(0, 'Agent').some(i => i.name === 'Sovereign Revolvers'));
  const awakening = equipmentFor(1, 'Agent');
  assert.equal(awakening[0].id, 747431);
  assert.ok(awakening.every(i => !i.name.includes('Pocket Watch') && i.name.includes('Wraith Scythe')));
  const fiery = awakening.find(i => i.id === 747631)!;
  assert.equal(fiery.tiers[9].aap - awakening[0].tiers[9].aap, 3);
  assert.equal(equipmentFor(1, 'Shai').find(i => i.name === 'Tuvala Sol')?.tiers[25].aap, 127);
  assert.equal(changeClass(plans.builds[0], 'Shai').removed.length, 1);
  assert.equal(changeClass(plans.builds[0], 'Valkyrie').removed.length, 0);
});

test('hearts, cups, Vell and both accessory and artifact slots contribute once to the right stats', () => {
  const draft = blank();
  for (const [i, name] of ['Sovereign Longsword', 'Sovereign Greatsword', 'Sovereign Shield'].entries()) {
    const base = draft.pieces[i] = piece(name, 10);
    const fiery = piece('Fiery ' + name, 10);
    assert.deepEqual([fiery.ap - base.ap, fiery.aap - base.aap], [i === 0 ? 3 : 0, i === 1 ? 3 : 0]);
    assert.equal(ingredients(base, fiery)?.id, 9771);
    draft.pieces[i] = fiery;
  }
  draft.pieces[8] = piece('Duskborne Kharazad Belt', 10);
  draft.pieces[9] = piece('Kharazad Ring', 1);
  draft.pieces[10] = piece('Kharazad Ring', 2);
  draft.pieces[13] = piece("Vell's Heart");
  draft.pieces[14] = draft.pieces[15] = piece("Kabua's Artifact");
  const stats = totals(draft);
  assert.equal(stats.ap, 2 + 156 + 58 + 26 + 17 + 18 + 3);
  assert.equal(stats.aap, stats.ap);
  assert.equal(stats.all, 3);
  assert.equal(stats.dr, 6 + 5 + 2 * 20);
  assert.equal(stats.monster, 76 + 45 + 77 + 2 * 7);
  assert.ok(validPlans({ ...initial, draft }));
});

test('Caphras costs only remaining stones and never accepts a different listing, name or level', () => {
  const current = piece("Griffon's Helmet", 20, 9);
  const target = piece("Griffon's Helmet", 20, 10);
  const count = 7224 - resolve(current.equipment)!.step!.total;
  assert.equal(target.dp, 90);
  assert.equal(ingredients(current, target)?.count, count);
  const row = listing(721003, 'Caphras Stone', 0);
  const price = (r: Listing) => priceFor(target, current, new Map([['721003:0', r]]), 'eu');
  assert.equal(price(row)?.quoted.cost, count * 500);
  assert.equal(price({ ...row, id: 1 }), undefined);
  assert.equal(price({ ...row, name: 'Other stone' }), undefined);
  assert.equal(price({ ...row, maxEnhance: 1 }), undefined);
  assert.equal(priceFor(target, piece('Blackstar Helmet', 20), new Map(), 'eu'), undefined);
});

const limits = { includeEmpty: false, locks: [], available: [] as string[], stock: false };
const target: Goal = { hand: 'ap', attack: 301, defense: 0 };
test('two cheap steps beat a better per-point price, including existing costs, locks and ownership', () => {
  const draft = blank();
  draft.ap = 267;
  draft.pieces[9] = draft.pieces[10] = piece('Kharazad Ring');
  draft.pieces[17].cost = 100;
  const option = (slot: number, level: number, cost: number) =>
    ({ slot, className: 'Warrior', piece: piece('Kharazad Ring', level, 0, cost) });
  const options = [option(9, 1, 4), option(10, 1, 5), option(9, 5, 10)];
  const plans = { ...initial, draft, options };
  assert.ok(validPlans(plans));
  const compare = (locks: number[] = []) => rank(draft, target, candidates(plans, target, { ...limits, locks }), []);
  const [best, alternative] = compare();
  assert.equal(best.cost, 109);
  assert.equal(alternative.cost, 110);
  assert.equal(best.changes.length, 2);
  assert.equal(totals(preview(draft, best)).ap, 301);
  assert.equal(totals(draft).ap, 299);
  assert.equal(compare([10])[0].cost, 110);
  options[1].piece.cost = 0;
  assert.equal(compare()[0].cost, 104);
  draft.pieces[10] = { ...draft.pieces[10], market: 'reprice' };
  assert.deepEqual(compare(), []);
});

test('one claim cannot fund two weapons and Distorted Black Stones stop after two qualifying slots', () => {
  const draft = blank();
  draft.pieces[0] = piece('Kzarka Longsword', 20);
  draft.pieces[2] = piece('Kutum Shield', 20);
  draft.pieces[3] = piece("Labreska's Helmet", 2);
  draft.pieces[4] = piece("Fallen God's Armor", 2);
  draft.pieces[5] = piece("Dahn's Gloves", 2);
  const stats = totals(draft);
  const actions = (goal: Goal, available: string[]) =>
    rank(draft, goal, candidates({ ...initial, draft }, goal, { ...limits, available }), available);
  const goal = { ...target, attack: stats.ap + 14 };
  assert.equal(actions(goal, ['pen']).length, 0);
  const defense = { ...target, attack: 0, defense: stats.dp + 6 };
  assert.equal(actions(defense, ['origin1']).length, 0);
  const best = actions(defense, ['origin1', 'origin2'])[0];
  const next = preview(draft, best);
  assert.equal(totals(next).dp, stats.dp + 6);
  assert.ok(validPlans({ ...initial, draft: next }));
  assert.equal(actions({ ...defense, defense: stats.dp + 9 }, ['origin1', 'origin2']).length, 0);
  assert.equal(actions({ ...defense, defense: stats.dp + 2, attack: stats.ap + 2 }, ['olvia']).length, 1);
});

test('spot attack checks the chosen hand and missing quotes still permit confirmed rewards', () => {
  const draft = blank();
  draft.pieces[1] = piece('Sovereign Greatsword', 9);
  draft.dp = 380;
  const goal: Goal = { attack: 154, hand: 'aap', defense: 380 };
  const estimate = (prices: Prices, available: string[]) => {
    const choices = candidates({ ...initial, draft }, goal, { ...limits, available });
    return rank(draft, goal, priceChanges(choices, draft, prices, 'eu', true), available);
  };
  const row = listing(9771, 'Inverted Heart of Garmoth', 0);
  assert.equal(estimate(new Map([['9771:0', row]]), [])[0].cost, 500);
  assert.deepEqual(estimate(new Map([['9771:0', { ...row, currentStock: 0 }]]), []), []);
  const next = preview(draft, estimate(new Map(), ['heart'])[0]);
  assert.equal(totals(next).ap, 0);
  assert.equal(totals(next).aap, 154);
  assert.equal(totals(next).cost, 0);
});

test('NOV and DEC Kharazad exchange only into the matching Ekleta and preserve the cup', () => {
  for (const [level, target] of [[9, 0], [10, 4]]) {
    for (const [slot, name] of [[7, 'Dawnbound Kharazad Necklace'], [8, 'Duskborne Kharazad Belt'],
      [9, 'Sunstarved Kharazad Ring'], [12, 'Moonhushed Kharazad Earring']] as const) {
      const current = piece(name, level);
      const result = exchangeFor(current, slot, 'Warrior')!;
      assert.equal(result.name, piece(name.replace('Kharazad', 'Ekleta'), target).name);
      assert.equal(result.cost, 0);
      assert.equal(result.all, current.all);
      assert.equal(exchangeFor(current, 3, 'Warrior'), undefined);
    }
  }
  const draft = blank();
  draft.pieces[10] = piece('Kharazad Ring', 10);
  const goal = { ...target, attack: 27, defense: 3 };
  const offers = candidates({ ...initial, draft }, goal, limits);
  const best = rank(draft, goal, offers, [])[0];
  assert.equal(best.cost, 0);
  assert.equal(preview(draft, best).pieces[10].name, 'TET Ekleta Ring');
  assert.equal(exchangeFor(piece('Kharazad Ring', 8), 10, 'Warrior'), undefined);
});

test('each Alustin craft consumes both exact materials and one matching entitlement', () => {
  const draft = blank();
  draft.pieces[9] = draft.pieces[10] = piece('Kharazad Ring', 4);
  const goal = { ...target, attack: 42 };
  const dawn = listing(820979, 'Essence of Dawn', 0, 67_500_000);
  const shard = listing(4998, 'Sharp Black Crystal Shard', 0, 5_500_000);
  const prices = new Map([['820979:0', { ...dawn, currentStock: 20 }], ['4998:0', { ...shard, currentStock: 100 }]]);
  const estimate = (available: string[], stock = true) => {
    const choices = candidates({ ...initial, draft }, goal, { ...limits, available });
    return rank(draft, goal, priceChanges(choices, draft, prices, 'eu', stock), available);
  };
  assert.deepEqual(estimate(['alustin2']), []);
  assert.deepEqual(estimate(['alustin0', 'alustin1']), []);
  const two = ['alustin2', 'alustin3'];
  const best = estimate(two)[0];
  assert.equal(best.cost, 1_900_000_000);
  assert.ok(validPlans({ ...initial, draft: preview(draft, best) }));
  prices.set('4998:0', { ...shard, currentStock: 99 });
  assert.deepEqual(estimate(two), []);
  assert.equal(estimate(two, false)[0].cost, 1_900_000_000);
  prices.set('4998:0', { ...shard, name: 'Other shard' });
  assert.deepEqual(estimate(two, false), []);
  prices.delete('4998:0');
  assert.deepEqual(estimate(two, false), []);
});

test('an unlisted one-step estimate returns to the exact draft and cannot price a different starting item', () => {
  for (const [slot, item, level] of [[0, 'Fiery Sovereign Longsword', 8], [3, 'Edana - Heavensmite', 8],
    [7, 'Ekleta Necklace', 8]] as const) {
    const draft = blank();
    draft.revision = 4;
    const current = draft.pieces[slot] = piece(item, level);
    const link = linkBuild(handoff('eu', resolve(current.equipment)!.item, level + 1), slot, 4);
    const params = new URLSearchParams(link);
    params.set('from', 'enhance');
    params.set('estimate', '464948712039');
    const offer = estimateOffer(params, 'eu', draft)!;
    assert.deepEqual(offer.slots, [slot]);
    const plans = { ...initial, draft, options: [{ className: 'Warrior', piece: offer.piece, slot, estimate: true as const }] };
    assert.ok(validPlans(plans));
    const goal = { ...target, attack: current.ap + (slot === 3 ? 0 : 1), defense: current.dp + (slot === 3 ? 1 : 0) };
    const ranks = () => rank(draft, goal, candidates(plans, goal, limits), []);
    const best = ranks()[0];
    assert.equal(best.cost, 464_948_712_039);
    assert.equal(preview(draft, best).pieces[slot].equipment?.level, level + 1);
    assert.equal(estimateOffer(params, 'na', draft), undefined);
    assert.equal(estimateOffer(params, 'eu', { ...draft, revision: 5 }), undefined);
    draft.pieces[slot] = piece(item, 7);
    assert.deepEqual(ranks(), []);
    assert.deepEqual(estimateOffer(params, 'eu', draft)?.slots, []);
    params.append('estimate', '1');
    assert.equal(estimateOffer(params, 'eu', draft), undefined);
  }
});
