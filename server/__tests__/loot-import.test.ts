import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLoot, readLootFile, vendorItems } from '../../src/grind/lootImport';
import { SPOTS } from '../../src/grind/spots';
import { fresh, initial, profit, rate, validProfile } from '../../src/grind/model';

const shard = { item: 'Shard of the Furious Night', quantity: 2, id: 8145 };
const file = {
  format: 'chronically-cronline/loot-v1', region: 'eu', spotId: 'orc-camp-elvia',
  durationMs: 1_800_000, trash: 10_000, drops: [shard],
};

test('a reviewed Orc file carries counts into an editable, locally priced draft', async () => {
  const blob = new File([JSON.stringify(file)], 'loot.json');
  const data = await readLootFile(blob, 'eu');
  assert.deepEqual(data, file);
  const draft = {
    ...fresh(SPOTS.find(s => s.id === data.spotId)!), trash: data.trash, banked: data.durationMs,
    costs: 10_000_000, drops: data.drops.map(d => ({ ...d, unitNet: 10_055_500 })),
  };
  assert.ok(validProfile({ ...initial, draft }));
  assert.equal(profit(draft), 195_111_000);
  assert.equal(rate(profit(draft), draft.banked), 390_222_000);
  assert.deepEqual(initial.history, []);
});

test('rejects incorrect regions, unknown spots, invalid counts, extraneous data and unsupported item IDs', () => {
  const bad = [
    null, [], {}, ...[
      { format: 'other' }, { region: 'na' }, { region: 'EU' }, { spotId: 'custom-hills' },
      { durationMs: 0 }, { durationMs: 86_400_001 }, { durationMs: 1.5 },
      { trash: -1 }, { trash: 1_000_001 }, { trash: '2' }, { raw: 'not part of the schema' },
      { drops: {} }, { drops: Array.from({ length: 31 }, (_, i) => ({ item: 'Item ' + i, quantity: 1 })) },
      { drops: [shard, { item: shard.item.toUpperCase(), quantity: 1 }] },
      ...[
        { item: '' }, { item: ' x ' }, { item: 'x'.repeat(81) }, { item: 'x\ny' },
        { unitNet: 10 }, { id: 999_999_999 }, { id: 721003 }, { id: '8145' },
        { quantity: 0 }, { quantity: 1_000_001 }, { quantity: 1.01 },
      ].map(d => ({ drops: [{ ...shard, ...d }] })),
    ].map(fields => ({ ...file, ...fields })),
  ];
  for (const invalid of bad) assert.throws(() => parseLoot(invalid, 'eu'));
  assert.throws(() => parseLoot({ ...file, region: 'console_eu' }, 'console_eu'), /PC/);
  const max = { ...file, durationMs: 86_400_000, trash: 1_000_000,
    drops: Array.from({ length: 30 }, (_, i) => ({ item: String(i).padStart(80, 'x'), quantity: 1_000_000 })) };
  assert.deepEqual(parseLoot(max, 'eu'), max);
  assert.deepEqual(parseLoot({ ...file, drops: [], trash: 0, durationMs: 1 }, 'eu').drops, []);
});

test('primary trash must be counted only once for every built-in spot', () => {
  for (const { id } of SPOTS) {
    const duplicate = { item: vendorItems[id].toLowerCase(), quantity: 1 };
    assert.throws(() => parseLoot({ ...file, spotId: id, drops: [duplicate] }, 'eu'), /trash count/);
  }
  assert.throws(() => parseLoot({ ...file, drops: [{ item: 'Oily   orange Mushroom', quantity: 1 }] }, 'eu'), /trash/);
});

test('rejects malformed, oversized and invalid UTF-8 exports before preview', async () => {
  await assert.rejects(readLootFile(new File(['{'], 'loot.json'), 'eu'), /UTF-8/);
  await assert.rejects(readLootFile(new File([' '.repeat(32769)], 'loot.json'), 'eu'), /32 KB/);
  const bytes = new TextEncoder().encode(JSON.stringify({ ...file, drops: [{ item: 'ZZ', quantity: 1 }] }));
  bytes[bytes.indexOf(90)] = 255;
  await assert.rejects(readLootFile(new File([bytes], 'loot.json'), 'eu'), /UTF-8/);
});
