import test from 'node:test';
import assert from 'node:assert/strict';
import type { OrderTier } from '../../shared/types.js';
import type { Listing, MarketDetail } from '../../shared/market.js';
import { buildOutfitMetrics } from '../scoring.js';
import { outfitPrice } from '../../shared/outfits.js';
import { marketOutfitQuote, outfitQuote } from '../../src/market/outfit';
import { linkedOffer } from '../../src/enhance/offer';
import { compareCrons, startingCrons } from '../../src/enhance/model';

const now = 1_790_000_000;
const premium = '[Lahn] Sanguine Petal Premium Set';

// Model two views of the same upstream observation, including the case
// where the item API worked but the order book had no response.
function paths(id: number, name: string, orders: OrderTier[] | null, stock = 0) {
  const listing: Listing = {
    name, id, sid: 0, minEnhance: 0, maxEnhance: 0, currentStock: stock, totalTrades: 999,
    priceMin: 700e6, basePrice: 2020e6, priceMax: 2170e6, lastSoldPrice: 2170e6, lastSoldTime: now - 60,
  };
  const market: MarketDetail = {
    region: 'eu', fetchedAt: now * 1000, stale: false, variants: [listing], orders, history: null,
  };
  const outfit = buildOutfitMetrics({
    region: 'eu', item_id: id, name, sub_category: 2, base_price: listing.basePrice,
    price_min: listing.priceMin, price_max: listing.priceMax, last_sold_price: listing.lastSoldPrice,
    last_sold_time: listing.lastSoldTime, current_stock: stock, total_trades: listing.totalTrades,
    max_price_buyers: orders ? 1 : null, total_buyers: orders ? 1 : null, total_sellers: orders ? stock : null,
    orders_json: orders && JSON.stringify(orders), item_synced_at: now, orders_synced_at: orders && now,
  }, { trades1h: 0, trades6h: 0, trades24h: 0, trades7d: 0, observedHours: 1 }, now);
  const pick = (link: string) => {
    const params = new URLSearchParams(link.split('?')[1]);
    assert.equal(linkedOffer(params, 'na', startingCrons), null);
    return linkedOffer(params, 'eu', startingCrons)!;
  };
  const fromMarket = marketOutfitQuote(listing, market)!;
  const fromOutfits = outfitQuote(outfit);
  assert.equal(fromMarket.href, fromOutfits.href);
  assert.equal(pick(outfitQuote(outfit, true).href).stale, true);
  assert.equal(pick(marketOutfitQuote(listing, { ...market, stale: true })!.href).stale, true);
  return { quote: pick(fromMarket.href), listing, market, outfit };
}

test('Market and Outfits propose the same preorder and exact mix before any user changes', () => {
  for (const orders of [null, [], [{ buyers: 9, sellers: 0, price: 2170e6 }]]) {
    const { quote } = paths(551061, premium, orders);
    assert.equal(quote.stock, 0);
    assert.equal(quote.checked, now * 1000);
    assert.equal(quote.price, 2170e6);
    const { vendorCost, offer } = compareCrons(quote);
    assert.deepEqual([vendorCost, offer?.boxes, offer?.vendorCount, offer?.best, offer?.saved],
      [11010e6, 3, 691, 8583e6, 2427e6]);
  }
});

test('only boxes at the quoted ask count as immediately available', () => {
  const { quote, listing, market } = paths(551061, premium, [
    { price: 2160e6, buyers: 0, sellers: 4 }, { price: 2120e6, buyers: 0, sellers: 1 },
  ], 5);
  assert.equal(quote.price, 2120e6);
  assert.equal(quote.stock, 1);
  const missing = paths(551061, premium, null, 3);
  assert.equal(missing.quote.stock, undefined);
  assert.equal(outfitQuote(missing.outfit).priceLabel, 'Estimate');
  assert.equal(outfitQuote(paths(551061, premium, [], 0).outfit).priceLabel, 'Bid');
  assert.equal(marketOutfitQuote({ ...listing, sid: 1 }, market), null);
  assert.equal(marketOutfitQuote({ ...listing, name: 'Awakening Weapon Exchange Coupon' }, market), null);
});

test('category-only bids estimate the same outfit price step until a book or market limit is available', () => {
  assert.equal(outfitPrice(null, 1100e6, 0, 0), 1180e6);
  assert.equal(outfitPrice(null, 2240e6, 0, 0), 2400e6);
  assert.equal(outfitPrice(null, 2020e6, 0, 0), 2170e6);
  assert.equal(outfitPrice(null, 2020e6, 2140e6, 0), 2140e6);
});

test('real set names retain distinct yields through both routes, including old guessed records', () => {
  for (const [id, name, stones] of [
    [617426, '[Wukong] Karmic Blaze Awakening Set', 735],
    [45881, 'Succession Classic Box', 801],
    [617427, '[Wukong] Karmic Blaze Outfit Set', 543],
    [21314, '[Ranger] Marine Romance Outfit Set', null],
    [613687, '[Female Classes] Choose Your Own Badakka Box', null],
  ] as const) {
    const { quote, outfit } = paths(id, name, []);
    assert.equal(quote.id, id);
    assert.equal(quote.name, name);
    if (stones) {
      assert.equal(quote.stones, stones);
      assert.ok(compareCrons(quote).offer);
    } else {
      assert.equal(quote.confirmed, false);
      assert.equal(compareCrons(quote).offer, null);
      const old = outfitQuote({ ...outfit, cronStones: 993, silverPerCron: 2_000_000 });
      assert.equal(old.stones, null);
      assert.doesNotMatch(old.href, /[?&]stones=/);
    }
  }
});
