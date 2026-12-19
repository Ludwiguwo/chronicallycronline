import test from 'node:test';
import assert from 'node:assert/strict';
import type { Listing } from '../../shared/market';
import { chanceAt, evaluate, gearEstimate, resolveTarget, targetFromLink, targetLink } from '../../src/enhance/target';
import { type Target, validators } from '../../src/enhance/validation';
import { exactPrice, materialsFor, supplyCost } from '../../src/enhance/materials';
import { linkedOffer } from '../../src/enhance/offer';
import { startingCrons, startingPlan } from '../../src/enhance/model';
import { equip, handoff } from '../../src/gear/equipment';
import { editPiece, blank, initial, totals } from '../../src/gear/model';
import { estimateOffer, linkBuild } from '../../src/gear/estimates';
import { candidates, priceChanges, rank } from '../../src/gear/routes';
import { parseBackup } from '../../src/lib/storage';

const query = (href: string) => new URLSearchParams(href.split('?')[1]);
const sovereign = { equipment: 747201, level: 9, fs: 300 };
const step = (plan: Target) => evaluate(plan, resolveTarget(plan)!, 3e6, 40e6, 50e6);
const approx = (actual: number, expected: number) => assert.ok(Math.abs(actual - expected) < 1e-8, String(actual));

test('Sovereign NOV weights protected attempts, materials and repairs on different events', () => {
  const { odds, nextCrons, result } = step(sovereign);
  assert.ok(result && odds);
  approx(odds, 1.5035);
  approx(result.outcomes[1].probability, .000485 * 31.1);
  approx(result.protectedAttempts, 55.5330426872);
  assert.equal(nextCrons, 2760);
  assert.equal(Math.round(result.crons), 153271);
  assert.equal(result.maxCrons, 455400);
  assert.equal(result.outcomes.length, 166);
  approx(result.expected - result.anvil, result.protectedAttempts);
  assert.equal(result.supplies, result.expected * 40e6);
  assert.equal(result.restoration, (result.expected - 1) * 50e6);
  const last = step({ ...sovereign, pity: 164 }).result!;
  assert.equal(last.maxCrons, nextCrons);
  approx(last.outcomes[0].probability, .000485 * 31);
  approx(last.anvil, 1 - .000485 * 31);
  const full = step({ ...sovereign, pity: 165 });
  assert.equal(full.odds, 100);
  assert.equal(full.nextCrons, 0);
  assert.equal(full.result!.maxCrons, 0);
  assert.equal(full.result!.worst, 40e6);
  assert.equal(full.result!.total, 40e6);
});

test('each family keeps its own chance, guarantee, protection and required material', () => {
  for (const [equipment, level, fs, chance, crons, pity, label] of [
    [11731, 9, 305, 9.765, 2790, 20, 'Causality Shardstone - Necklace'],
    [12144, 9, 305, 11.466, 3290, 17, 'Apeiron Ring'],
    [12140, 9, 280, 9.28, 2850, 25, 'Essence of Dawn x15'],
    [12140, 10, 300, 5.332, 3650, 30, 'Dawn Black Stone'],
    [930601, 9, 320, 2.3265, 2760, 65, "Edana's Black Stone"],
    [715001, 20, 200, 4.2, 3670, 15, 'Flawless Magical Black Stone'],
  ] as const) {
    const plan = { equipment, level, fs };
    const r = step(plan);
    approx(r.odds!, chance);
    assert.equal(r.result!.maxCrons, crons * pity);
    assert.equal(r.risk, 0);
    assert.equal(step({ ...plan, off: 1 }).risk, 1);
    const mat = materialsFor(resolveTarget(plan)!);
    assert.equal(mat.label, label);
    assert.equal(mat.wear, 20);
  }
  assert.equal(step({ equipment: 11731, level: 1, fs: 500 }).result, undefined);
  const soft = resolveTarget({ equipment: 12140, level: 1 })!;
  approx(chanceAt(soft.tier, 40)!, 72.372);
  assert.equal(chanceAt(soft.tier, 500)!, 90);
});

test('protected legacy accessories retain risk, and life accessories use fixed chances', () => {
  const plan = { equipment: 11653, level: 2, pity: 5, fs: 50, regrade: 1e9 };
  const r = step(plan);
  approx(r.odds!, 52);
  approx(r.result!.downgrades, .48 * .4);
  assert.equal(Math.round(r.result!.recovery), 192e6);
  assert.equal(r.result!.worst, 80e6 + 50e6 + 288 * 3e6 + 1e9);
  const unprotected = step({ ...plan, off: 1 });
  assert.equal(unprotected.risk, 1);
  assert.equal(unprotected.result!.maxCrons, 0);
  assert.match(unprotected.loss, /destroyed/);
  const fixed = step({ equipment: 705511, level: 5, fs: 100 });
  assert.equal(fixed.odds, 5);
  assert.equal(fixed.result!.outcomes[1].probability, .05);
  assert.equal(fixed.risk, .4);
  assert.equal(step({ equipment: 705535, level: 10, fs: 200 }).risk, 0);
});

test('Slumbering Origin separates a guaranteed quest stone from limited silent protection', () => {
  const plan = { equipment: 719898, level: 3, stone: 1 };
  const free = step(plan);
  assert.equal(free.odds, 100);
  assert.equal(free.result!.total, 0);
  assert.equal(free.nextCrons, 0);
  assert.equal(resolveTarget({ ...plan, level: 4 }), undefined);
  assert.equal(resolveTarget({ ...sovereign, crystals: 4 }), undefined);
  const tet = { equipment: 719898, level: 4, fs: 200 };
  const ordinary = step(tet);
  const protectedTry = step({ ...tet, crystals: 4 });
  assert.equal(protectedTry.nextCrons, 0);
  assert.equal(protectedTry.odds, ordinary.odds);
  assert.equal(protectedTry.result!.maxCrons, 16 * 2700);
  assert.equal(protectedTry.result!.supplies, ordinary.result!.supplies);
  assert.equal(step({ ...tet, crystals: 4, pity: 17 }).result!.maxCrons, 0);
});

test('a material budget needs every ingredient and an exact regional tier', () => {
  const gear = resolveTarget({ equipment: 12142, level: 5 })!;
  const mat = materialsFor(gear);
  assert.equal(mat.parts[0].name, 'Twilight of the End - Ring');
  const prices = new Map<string, Listing>();
  for (const { id, name } of [...mat.parts, { id: 44195, name: 'Memory Fragment' }]) {
    prices.set(id + ':0', { id: id!, name, currentStock: 0, basePrice: 100, sid: 0,
      minEnhance: 0, maxEnhance: 0, totalTrades: 1, priceMin: 1, priceMax: 10, lastSoldPrice: 5, lastSoldTime: 5 });
  }
  assert.equal(supplyCost(mat, gear.item.grade, prices).materials, 3500);
  assert.equal(supplyCost(mat, gear.item.grade, prices).repair, 2000);
  prices.get('821423:0')!.maxEnhance = 2;
  assert.equal(supplyCost(mat, gear.item.grade, prices).materials, undefined);
  assert.equal(exactPrice(prices, 44195, 'Other material'), undefined);
  const edana = materialsFor(resolveTarget({ equipment: 930601, level: 9 })!);
  assert.equal(supplyCost(edana, 5, prices).materials, undefined);
});

test('a linked target preserves the quote, raw tier and stacks without changing legacy backups', () => {
  const plan = { ...sovereign, pity: 42, repair: 7, materials: 1e6 };
  const linked = new URLSearchParams('region=eu&price=1500000000&stones=993&name=Example');
  const params = query(targetLink('crons', 'eu', plan, linked));
  assert.deepEqual(targetFromLink(params, 'eu'), plan);
  assert.equal(linkedOffer(params, 'eu', startingCrons)?.price, 1500000000);
  assert.equal(targetFromLink(params, 'na'), undefined);
  for (const bad of ['fs=-1', 'fs=1.5', 'pity=166', 'equipment=70', 'level=11', 'level=1e1', 'stone=1']) {
    const invalid = new URLSearchParams(params);
    const [key, value] = bad.split('=');
    invalid.set(key, value);
    assert.equal(targetFromLink(invalid, 'eu'), undefined);
  }
  params.append('region', 'eu');
  assert.equal(targetFromLink(params, 'eu'), undefined);
  const data = { 'enhance.eu': startingPlan, 'crons.eu': startingCrons, 'enhanceTarget.eu': plan };
  const backup = JSON.stringify({ app: 'ChronicallyCronline', version: 1, data });
  assert.deepEqual(Object.fromEntries(parseBackup(backup, validators)), data);
});

test('a fully priced one-level estimate reaches Gear even when no auction route is available', () => {
  const draft = blank();
  const { item, previous } = resolveTarget(sovereign)!;
  draft.pieces[0] = editPiece(equip(item, previous), { cost: 0 });
  draft.revision = 42;
  const goal = { hand: 'ap' as const, attack: totals(draft).ap + 1, defense: 0 };
  const limits = { available: [], includeEmpty: false, locks: [], stock: true };
  const source = new URLSearchParams(linkBuild(handoff('eu', item, 9), 0, draft.revision, 'zephyros', 'ap'));
  const crons = query(targetLink('crons', 'eu', sovereign, source));
  const enhance = query(targetLink('enhance', 'eu', sovereign, crons));
  const budget = step(sovereign).result!.total;
  const back = query(gearEstimate('eu', sovereign, enhance, budget)!);
  assert.equal(back.get('spot'), 'zephyros');
  assert.equal(back.get('hand'), 'ap');
  const offer = estimateOffer(back, 'eu', draft)!;
  assert.deepEqual(offer.slots, [0]);
  assert.equal(estimateOffer(back, 'eu', { ...draft, revision: 43 }), undefined);
  const option = { className: 'Warrior', piece: offer.piece, slot: 0, estimate: true as const };
  const routes = (options: (typeof option)[]) => {
    const raw = candidates({ ...initial, draft, options }, goal, limits);
    return rank(draft, goal, priceChanges(raw, draft, new Map(), 'eu', true), []);
  };
  assert.deepEqual(routes([]), []);
  assert.equal(routes([option])[0].cost, Math.ceil(budget));
  assert.equal(draft.pieces[0].equipment!.level, 8);
});
