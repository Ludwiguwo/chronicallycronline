import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeBackup, parseBackup, readStored, restoreBackup, writeStored } from '../../src/lib/storage';
import { validators } from '../../src/lib/profile';
import { route, searchTools } from '../../src/lib/tools';
import { validOutfitOrders } from '../../shared/outfits';

function memory(failKey?: string) {
  const store = new Map<string, string>();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => store.get(key) ?? null,
      removeItem: (key: string) => store.delete(key),
      setItem: (key: string, value: string) => {
        if (failKey && key.endsWith(failKey)) throw new Error('Storage full');
        store.set(key, value);
      },
    },
  });
  return store;
}

test('backup round-trip restores supported values and leaves other local records in place', () => {
  const store = memory();
  store.set('another-app', 'unrelated');
  writeStored('region', 'console_na');
  writeStored('pins', ['tasks', 'market']);
  writeStored('name', 'Morco');
  const backup = makeBackup(validators);
  assert.ok(!backup.includes('unrelated'));
  writeStored('region', 'eu');
  writeStored('theme', 'light');
  restoreBackup(backup, validators);
  assert.equal(readStored('region', 'eu', validators.region), 'console_na');
  assert.deepEqual(readStored('pins', [], validators.pins), ['tasks', 'market']);
  assert.equal(readStored('theme', 'dark', validators.theme), 'light');
  assert.equal(store.get('another-app'), 'unrelated');
});

test('rejects invalid restores before any write including nested and unknown keys', () => {
  const store = memory();
  writeStored('name', 'Fughar');
  const backup = JSON.parse(makeBackup(validators));
  for (const invalid of [{ region: 'invalid' }, { pins: ['home'] }, { pins: ['gear','gear'] },
    { pins: [null] }, { constructor: 1 }, { unknown: true }]) {
    const data = { name: 'changed', ...invalid };
    assert.throws(() => restoreBackup(JSON.stringify({ ...backup, data }), validators), /Invalid/);
    assert.equal(readStored('name', '', validators.name), 'Fughar');
  }
  assert.throws(() => parseBackup('bad JSON', validators));
  assert.throws(() => parseBackup(JSON.stringify({ ...backup, version: 20 }), validators));
  store.set('cc.v1.region', '{bad');
  assert.equal(readStored('region', 'eu', validators.region), 'eu');
});

test('quota failures roll back imported records and retain edits for a tab-only export', () => {
  memory('pins');
  writeStored('region', 'eu');
  const bad = JSON.stringify({ app: 'ChronicallyCronline', version: 1, data: { region: 'na', name: 'Jane', pins: ['tasks'] } });
  assert.throws(() => restoreBackup(bad, validators), /Cannot save/);
  assert.equal(readStored('region', '', validators.region), 'eu');
  assert.equal(readStored('name', '', validators.name), '');
  writeStored('pins', ['grind']);
  assert.deepEqual(JSON.parse(makeBackup(validators)).data.pins, ['grind']);
});

test('tool search, default route and escaped links work with multiword names', () => {
  assert.equal(route('').tool, 'home');
  assert.equal(route('#/market?q=Sword%20%26%20Shield%3F').params.get('q'), 'Sword & Shield?');
  assert.equal(searchTools('  reset   Weekly ')[0].id, 'weekly');
  assert.equal(searchTools('pity')[0].id, 'enhance');
  assert.deepEqual(searchTools('unavailable tool'), []);
});

test('only observed, well-formed outfit order books can produce a zero-buyer estimate', () => {
  const book = { id: 101, sid: 0, orders: [] };
  assert.ok(validOutfitOrders(book));
  assert.ok(!validOutfitOrders({ ...book, orders: null }));
  assert.ok(!validOutfitOrders({ ...book, sid: 1 }));
  assert.ok(!validOutfitOrders({ ...book, orders: [{ price: 99, sellers: 0 }] }));
  assert.ok(!validOutfitOrders({ ...book, orders: [{ price: 99, sellers: 0, buyers: -1 }] }));
});
