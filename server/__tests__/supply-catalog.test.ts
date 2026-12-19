import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { conflicts, itemFor, matchesSupply, SUPPLIES } from '../../src/grind/catalog';
import { addSupply, supplyTotals, validSupplies } from '../../src/grind/supplies';
import type { Supply } from '../../src/grind/supplyTypes';

test('catalog keys survive lookup and numeric icons match the quoted market item', () => {
  const ids = new Set<number>();
  for (const item of SUPPLIES) {
    assert.equal(itemFor(item.key), item);
    assert.ok(!item.key.startsWith('custom-'));
    assert.notEqual(item.vendor === undefined, item.marketId === undefined, item.key);
    if (item.marketId) {
      assert.ok(!ids.has(item.marketId), item.name);
      ids.add(item.marketId);
      assert.equal(item.icon, `/bdo/supplies/${item.marketId}.png`);
    }
    const path = item.icon;
    assert.ok(path?.startsWith('/bdo/supplies/'), item.name);
    const png = readFileSync(new URL('../../public' + path, import.meta.url));
    assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
    const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
    const expected = path === '/bdo/supplies/camp.png' ? [748, 536]
      : path === '/bdo/supplies/body.png' ? [32, 32] : [44, 44];
    assert.deepEqual(size, expected, item.name);
  }
  assert.equal(itemFor('constructor'), undefined);
});

test('replacement works in both directions and never crosses supply groups', () => {
  for (const a of SUPPLIES) for (const b of SUPPLIES) {
    assert.equal(conflicts(a, b), conflicts(b, a), a.key + ' / ' + b.key);
    if (a.group !== b.group) assert.equal(conflicts(a, b), false);
  }
});

const duration = 61 * 60_000;
function select(...keys: string[]) {
  return keys.reduce<Supply[]>((lines, key) => {
    const item = itemFor(key);
    assert.ok(item, key);
    return addSupply(lines, item, duration);
  }, []);
}

test('rotations keep distinct effects, replace grades, and yield to any one draught', () => {
  const rotation = ['courage', 'elixir-704', 'elixir-698', 'elixir-699', 'elixir-713'];
  const selected = select(...rotation);
  assert.deepEqual(selected.map(line => [line.key, line.uses]), [
    ['courage', 4], ['elixir-704', 7], ['elixir-699', 5], ['elixir-713', 5],
  ]);
  assert.ok(validSupplies(selected, duration));
  for (const item of SUPPLIES.filter(i => i.name.includes('Draught'))) {
    assert.deepEqual(select(...rotation, item.key).map(l => l.key), ['courage', item.key]);
    assert.deepEqual(select(item.key, ...rotation), selected);
    assert.deepEqual(select(item.key, 'beast', 'spirits', 'courage').map(l => l.key), ['beast', 'courage']);
  }
  assert.deepEqual(select('elixir-705', 'elixir-672', 'elixir-670', 'elixir-741').map(l => l.key),
    ['elixir-672', 'elixir-741']);
});

test('staggered ordinary meals and independent camp purchases keep their own rates', () => {
  const camp = ['luck-1', 'turning-gates', 'boon-300', 'luck-5', 'body-120', 'boon-60'];
  const lines = select(...camp);
  assert.deepEqual(lines.map(l => l.key), ['luck-5', 'body-120', 'boon-60']);
  assert.deepEqual(supplyTotals(lines), { total: 105_750_000, partial: false });
  assert.deepEqual(select('simple', 'valencia', 'knight').map(l => l.key), ['valencia', 'knight']);
  assert.deepEqual(select('valencia', 'knight', 'exquisite').map(l => l.key), ['exquisite']);
});

test('the full catalog matches tile labels and separate words across categories', () => {
  const search = (query: string) => SUPPLIES.filter(item => matchesSupply(item, query)).map(item => item.key);
  assert.deepEqual(search('Harmony Kama'), ['harmony-kamasylvia', 'immortal-harmony-kamasylvia']);
  assert.deepEqual(search('[Kamasylvia] - HARMONY'), ['harmony-kamasylvia', 'immortal-harmony-kamasylvia']);
  assert.deepEqual(search('Edania imm harmony'), ['immortal-harmony-edania']);
  assert.deepEqual(search('Frenzy Corr'), ['frenzy-corruption']);
  assert.deepEqual(search('Frenzy Draught of Corruption'), ['frenzy-corruption']);
  assert.deepEqual(search('HP (XL)'), ['hp']);
  assert.deepEqual(search('adventurers luck v'), ['luck-5']);
  assert.deepEqual(search('missing item'), []);
  assert.equal(search(' ').length, SUPPLIES.length);
  for (const item of SUPPLIES) assert.ok(matchesSupply(item, item.shortName ?? item.name), item.name);
});

test('Immortal Harmony replaces the current draught and uses its own regional listing', () => {
  for (const [i, suffix] of ['', '-human', '-demihuman', '-kamasylvia', '-edania'].entries()) {
    const key = 'immortal-harmony' + suffix;
    const lines = select('harmony' + suffix, key);
    assert.equal(lines.length, 1);
    assert.equal(itemFor(lines[0].key)?.marketId, 1400 + 2 * i);
    assert.equal(lines[0].uses, 4);
    assert.equal(lines[0].unit, null);
    assert.deepEqual(select(key, 'frenzy').map(l => l.key), ['frenzy']);
  }
});
