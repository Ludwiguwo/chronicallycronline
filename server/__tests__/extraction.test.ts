import test from 'node:test';
import assert from 'node:assert/strict';
import { extractionFor } from '../../shared/extraction.js';
import { classifyOutfit } from '../classifier.js';
import { MarketDatabase } from '../db.js';
import { buildOutfitMetrics } from '../scoring.js';

test('English set variants have the same yield across prices and listing categories', () => {
  for (const [id, name, stones] of [
    [551061, '[Lahn] Sanguine Petal Premium Set', 993],
    [608000, '[Mystic] Sapphire Storm Premium Set (Squall)', 993],
    [21055, '[Ranger] Tyrie Classic Set (Short)', 801],
    [45881, 'Succession Classic Box', 801],
    [45885, '[Event] Succession Classic Box', 801],
    [617426, '[Wukong] Karmic Blaze Awakening Set', 735],
    [623137, '[Agent] Reaper of Hexe Awakening Set', 735],
    [21313, '[Warrior] Marine Romance Outfit Set', 543],
  ] as const) {
    assert.equal(extractionFor(name, id)?.stones, stones, name);
    for (const [price, category] of [[500_000_000, 1], [3_830_000_000, 5]]) {
      const meta = classifyOutfit(id, name, price, category);
      assert.equal(meta.cronStones, stones, name);
      assert.equal(meta.valksCry, stones / 3, name);
    }
  }
});

test('ordinary equipment and individual boxes cannot be mistaken for sets', () => {
  for (const name of [
    'Blackstar Awakening Weapon Box', 'Awakening Weapon', 'Premium Horse Appearance Change Coupon',
    '[Male Classes] Badakka Gloves Box', '[Shai] Descendant of Sherekhan Outfit',
  ]) assert.equal(extractionFor(name), null, name);
});

test('the name and ID must agree for exceptions, even when two classes share a design', () => {
  assert.equal(extractionFor('  [EVENT]   Classic Outfit Box ', 45820)?.stones, 801);
  for (const [name, id] of [
    ['[Event] Classic Outfit Box', undefined],
    ['[Event] Spring Blossom Outfit Box', 45820],
    ['[Event] Classic Outfit Box', 767018],
    ['[Ranger] Marine Romance Outfit Set', 21314],
    ['[Ranger] Marine Romance Outfit Set', 21313],
    ['[Warrior] Marine Romance Outfit Set', 21314],
    ['[Guardian] Kharoxia Classic Set', 601219],
    ['[Female Classes] Choose Your Own Badakka Box', 613687],
    ["[Witch] All Howls' Eve Outfit Set A", 622419],
    ['[Witch] Lifeguard Outfit Set', 620976],
  ] as const) assert.equal(extractionFor(name, id)?.stones, null, name);
});

test('cached rows retain trade data and only supported sets report savings', t => {
  const db = new MarketDatabase(':memory:');
  t.after(() => db.close());
  const now = 1_800_000_000;
  const listing = { currentStock: 1, totalTrades: 24, subCategory: 2, basePrice: 2_020_000_000 };
  db.upsertCategoryItems('eu', [
    { ...listing, itemId: 551061, name: '[Lahn] Sanguine Petal Premium Set' },
    { ...listing, itemId: 21314, name: '[Ranger] Marine Romance Outfit Set' },
  ], now - 60);
  const deltas = { trades1h: 1, trades6h: 1, trades24h: 1, trades7d: 1, observedHours: 1 };
  const known = buildOutfitMetrics(db.getOutfitById('eu', 551061)!, deltas, now);
  assert.equal(known.silverPerCron, Math.round(known.effectiveBidPrice / 993));
  assert.equal(known.silverSavedVsNpc, 993 * 3_000_000 - known.effectiveBidPrice);
  const unknown = buildOutfitMetrics(db.getOutfitById('eu', 21314)!, deltas, now);
  assert.equal(unknown.effectiveBidPrice, known.effectiveBidPrice);
  assert.equal(unknown.expectedFillDays, 0);
  assert.equal(unknown.trades1h, 1);
  assert.equal(unknown.cronStones, 0);
  assert.equal(unknown.valksCry, 0);
  assert.equal(unknown.silverPerCron, null);
  assert.equal(unknown.silverSavedVsNpc, null);
  assert.equal(unknown.savingsPctVsNpc, null);
});
