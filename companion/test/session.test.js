import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { catalog, DAY, exportLoot, fresh, record, recover } from '../session.js';

// Check compatibility against the actual website parser, including its
// spot-specific trash table. Neither package depends on the other at runtime.
const website = await build({
  entryPoints: ['../src/grind/lootImport.ts'], bundle: true, format: 'esm', write: false,
});
const { readLootFile } = await import('data:text/javascript;base64,' + Buffer.from(website.outputFiles[0].contents).toString('base64'));

const stopped = () => ({ ...fresh(), status: 'stopped', elapsedMs: 1_800_000 });
const row = (item, quantity) => ({ item, quantity });
const shard = 'Shard of the Furious Night';

test('reviewed totals survive the actual website reader without double-counting trash', async () => {
  const draft = stopped();
  record(draft, {
    accepted: [row('Oily Orange Mushroom', 9999), row('oily  orange mushroom', 1), row(shard, 2)],
    review: [{ item: 'Indistinct', confidence: 12, quantity: null, raw: 'not for export' }],
  });
  assert.throws(() => exportLoot(draft), /remaining reads/);
  draft.review.pop();
  const output = exportLoot(draft);
  const file = new File([JSON.stringify(output)], 'loot.json');
  assert.deepEqual(await readLootFile(file, 'eu'), {
    format: 'chronically-cronline/loot-v1', region: 'eu', spotId: 'orc-camp-elvia',
    durationMs: 1800000, trash: 10000, drops: [{ item: shard, quantity: 2, id: 8145 }],
  });
});

test('each spot recognizes only its own primary vendor item, all PC regions round-trip', async () => {
  for (const { id, trashName } of catalog.spots) {
    for (const { code } of catalog.regions) {
      const session = { ...stopped(), region: code, spotId: id };
      record(session, { accepted: [row(trashName, 7), row('A custom item', 11)], review: [] });
      const file = new File([JSON.stringify(exportLoot(session))], 'loot.json');
      const imported = await readLootFile(file, code);
      assert.equal(imported.trash, 7);
      assert.deepEqual(imported.drops, [row('A custom item', 11)]);
    }
  }
});

test('IDs only come from exact canonical names, no prices or unreviewed fields travel', () => {
  const draft = stopped();
  draft.items.push({ item: '  My item  ', quantity: 77, confidence: 95, price: 99, raw: 'crop', id: 8145 });
  draft.items.push(row('PRI: ' + shard, 2), row(shard.toLowerCase(), 3));
  assert.deepEqual(exportLoot(draft).drops, [row('My item', 77), row('PRI: ' + shard, 2), row(shard.toLowerCase(), 3)]);
});

test('ambiguous trash and duplicate names never silently pass or merge at export', () => {
  const draft = stopped();
  draft.items = [row('Oily Orange Mushroom', 1)];
  assert.throws(() => exportLoot(draft), /vendor trash/);
  draft.trashItem = 'missing';
  assert.throws(() => exportLoot(draft), /vendor trash/);
  draft.trashItem = null;
  draft.items = [row("Krogdalo's Feather", 4), row('krogdalo\u2019s  feather', 1)];
  assert.throws(() => exportLoot(draft), /duplicate/);
});

test('export boundaries are checked, never truncated', () => {
  const draft = stopped();
  const items = Array.from({ length: 30 }, (_, i) => row(String(i).padStart(80, 'a'), 1_000_000));
  assert.equal(exportLoot({ ...draft, elapsedMs: DAY, items }).drops.length, 30);
  for (const invalid of [
    { region: 'console_na' }, { spotId: 'other' }, { status: 'running' }, { status: 'paused' },
    { elapsedMs: 0 }, { elapsedMs: DAY + 1 }, { elapsedMs: 2.5 },
    { items: [...items, row('extra', 1)] }, { items: [row('a'.repeat(81), 1)] },
    { items: [row(' ', 4)] }, { items: [row('Bad\u200dname', 1)] },
    ...[1.5, 0, -1, 1000001, NaN].map(q => ({ items: [row('item', q)] })),
  ]) assert.throws(() => exportLoot({ ...draft, ...invalid }));
});

test('recovery resumes no capture or elapsed time and keeps unresolved edits', () => {
  const draft = { ...stopped(), status: 'running', review: [{ item: 'Unknown', quantity: null, confidence: 42 }] };
  assert.deepEqual(recover(draft), { ...draft, status: 'paused' });
  assert.throws(() => recover({ ...draft, elapsedMs: -1 }));
  assert.throws(() => recover({ ...draft, items: [null] }));
});
