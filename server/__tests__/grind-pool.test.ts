import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { burst, poolRequest, sqlitePool, type PoolStore } from '../pool.js';
import { POOL_RULES, validObservation, type Observation } from '../../shared/pool.js';

const schema = readFileSync('migrations/0002_pool.sql', 'utf8');
function open() {
  const db = new DatabaseSync(':memory:');
  db.exec(schema);
  db.exec(readFileSync('migrations/0004_pool_withdrawals.sql', 'utf8'));
  return db;
}

function example(i: number) {
  const sample: Observation = {
    rules: POOL_RULES, region:'eu', spot:'orc-camp-elvia', minutes:60, rate:100, amount:80,
    trash:18000 + i, items:[[8145, i === 4 ? 1 : 0]],
  };
  if (i !== 0) sample.items.push([8135, 2]);
  return { key:(i + 1).toString(16).padStart(64, '0'), sample };
}

const query = new URLSearchParams();
function request(store: PoolStore, method: string, value: unknown, site = 'same-origin') {
  const body = (async function* () { yield new TextEncoder().encode(JSON.stringify(value)); })();
  return poolRequest(store, { method, query, body, site, type:'application/json' });
}

async function read(store: PoolStore, region = 'eu') {
  const response = await poolRequest(store, { method:'GET', query:new URLSearchParams({ region }) });
  assert.equal(response.status, 200);
  assert.ok('spots' in response.body);
  return response.body.spots;
}

test('complete cohorts only, explicit zero counts, response loss, independent keys and withdrawal', async () => {
  const db = open();
  const store = sqlitePool(db);
  const post = (i: number) => request(store, 'POST', example(i));
  const withdraw = (i: number) => request(store, 'DELETE', { key:example(i).key });
  for (let i=0; i<4; i++) {
    assert.equal((await post(i)).status, 200);
    assert.deepEqual(await read(store), []);
  }
  await post(4);
  const replay = example(4);
  replay.sample.items.reverse();
  assert.equal((await request(store, 'POST', replay)).status, 200);
  assert.equal((await request(store, 'POST', { ...replay, key:example(15).key })).status, 409);
  assert.equal((await request(store, 'POST', { ...replay, sample:example(9).sample })).status, 409);
  assert.deepEqual(await read(store, 'na'), []);
  assert.deepEqual(await read(store), [
    { spot:'orc-camp-elvia', samples:5, hours:5, baseTrash:10001,
      items:[{ id:8145, samples:5, hours:5, base:0.1, byAmount:0.11111, observed:0.2 }] },
  ]);
  assert.equal(db.prepare('SELECT count(*) n FROM grind_pool').get()!.n, 5);
  assert.equal(db.prepare('SELECT receipt FROM grind_pool WHERE receipt=?').get(replay.key), undefined);
  const first = db.prepare('SELECT cohort FROM grind_pool LIMIT 1').get()!.cohort;
  for (let i=0;i<2;i++) assert.equal((await withdraw(4)).status, 200);
  assert.deepEqual(await read(store), []);
  // A delayed upload cannot revive a withdrawn run. Sharing the same
  // measurement deliberately with a fresh key starts a new group.
  assert.equal((await post(4)).status, 409);
  assert.equal((await request(store, 'POST', { ...example(4), key:example(20).key })).status, 200);
  for (let i=5; i<8; i++) {
    assert.equal((await post(i)).status, 200);
    assert.deepEqual(await read(store), []);
  }
  await post(8);
  const second = await read(store);
  assert.equal(second[0].samples, 5);
  assert.notEqual(db.prepare('SELECT cohort FROM grind_pool WHERE trash=18004').get()!.cohort, first);
  await withdraw(2);
  assert.deepEqual(await read(store), second);
  await withdraw(4);
  assert.deepEqual(await read(store), second);
  await withdraw(20);
  assert.deepEqual(await read(store), []);
  db.close();
});

test('older rules are isolated and high-volume spots rotate whole groups, with no clocks or identifiers', async () => {
  const db = open();
  const store = sqlitePool(db);
  const insert = db.prepare("INSERT INTO grind_pool(receipt,region,spot,minutes,rate,amount,trash,items,rules) VALUES (?, 'eu','orc-camp-elvia',60,0,0,?,'[]',?)");
  for (let i=0; i<5; i++) insert.run('old' + i, 100+i, 0);
  assert.deepEqual(await read(store), []);
  for (let i=0; i<1010; i++) insert.run('new' + i, 100+i, POOL_RULES);
  const n = Number(db.prepare('SELECT count(*) n FROM grind_pool').get()!.n);
  assert.ok(n <= 1000 && n >= 995 && n % 5 === 0);
  assert.equal(db.prepare('SELECT 1 FROM grind_pool WHERE rules=0 OR trash<105').get(), undefined);
  assert.equal((await read(store))[0].samples, n);
  assert.equal(db.prepare('SELECT count(DISTINCT cohort) n FROM grind_pool').get()!.n, n / 5);
  assert.deepEqual(db.prepare("PRAGMA table_info(grind_pool)").all().map(row => row.name),
    ['receipt','region','spot','minutes','rate','amount','trash','items','cohort','rules']);
  db.close();
});

test('strict allowlist, streaming size cap, same-site restriction, no arbitrary filters and bounded retries', async () => {
  const db = open();
  const store = sqlitePool(db);
  const entry = example(0);
  for (const change of [{ minutes:4 },{ minutes:361 },{ notes:'private' },{ price:1 },{ rules:0 },
    { region:'unknown' },{ amount:105 },{ rate:12.4 },{ rate:500.5 },{ trash:180001 },{ trash:0 },
    { items:[[8145,1],[8145,0]] },{ items:[[8145,1,'extra']] },{ items:[[12094,1]] },
    { items:[[8145,12001]] },{ items:[[8145,-1]] },{ spot:'constructor' }]) {
    assert.equal(validObservation({ ...entry.sample, ...change }), false);
  }
  for (const bad of [{ ...entry, user:'private' }, { sample:entry.sample }, { ...entry, key:'x'.repeat(8300) },
    { ...entry, sample:{ ...entry.sample, timestamp:1243 } }]) {
    assert.equal((await request(store, 'POST', bad)).status, 400);
  }
  assert.equal((await request(store, 'POST', entry, 'cross-site')).status, 403);
  for (const args of ['region=eu&item=8145','region=eu&region=eu','region=eu&spot=orc-camp-elvia','region=zz']) {
    assert.equal((await poolRequest(store, { method:'GET', query:new URLSearchParams(args) })).status, 400);
  }
  const offline = { ...store, run:async () => { throw new Error('private'); } };
  const failed = await request(offline, 'POST', entry);
  assert.equal(failed.status, 503);
  assert.doesNotMatch(JSON.stringify(failed.body), /private/);
  let now = 0;
  const admit = burst(2, () => now);
  assert.deepEqual([admit(), admit(), admit()], [true,true,false]);
  now = 60000;
  assert.ok(admit());
  db.close();
});

test('retired zones, rule versions and unreadable measurements can only be withdrawn', async t => {
  const { receipts, publish } = await import('../../src/grind/poolClient');
  const storage = new Map<string,string>();
  const values = [JSON.stringify({ pending:true, sample:{ ...example(1).sample, rules:0 } }),
    JSON.stringify({ pending:true, sample:{ ...example(1).sample, spot:'unavailable' } }), '{'];
  values.forEach((v,i) => storage.set('cc.removal.v1.eu.' + example(i).key, v));
  const saved = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{
    length:storage.size, key:(i:number) => [...storage.keys()][i], getItem:(s:string) => storage.get(s),
    removeItem:(s:string) => storage.delete(s),
  } });
  t.after(() => Object.defineProperty(globalThis, 'localStorage', { value:saved, configurable:true }));
  const requests = t.mock.method(globalThis, 'fetch', async (_: string, opts: RequestInit) => {
    assert.equal(opts.method, 'DELETE');
    assert.deepEqual(Object.keys(JSON.parse(String(opts.body))), ['key']);
    assert.equal(opts.referrerPolicy, 'no-referrer');
    assert.equal(opts.credentials, 'omit');
    return Response.json({ ok:true });
  });
  assert.deepEqual(receipts('na'), []);
  const retired = receipts('eu');
  assert.equal(retired.length, 3);
  for (const row of retired) {
    assert.equal(row.sample, undefined);
    assert.equal(await publish(row), 'invalid');
    assert.equal(await publish(row, true), 'removed');
  }
  assert.equal(requests.mock.calls.length, 3);
  assert.equal(storage.size, 0);
});

test('withdrawal before upload suppresses delayed requests and retains only recent digests', async t => {
  const db = open();
  t.after(() => db.close());
  const store = sqlitePool(db);
  const old = example(30);
  const remove = () => request(store, 'DELETE', { key:old.key });
  assert.equal((await remove()).status, 200);
  assert.equal((await remove()).status, 200);
  assert.equal((await request(store, 'POST', old)).status, 409);
  assert.equal(db.prepare('SELECT count(*) n FROM grind_pool').get()!.n, 0);
  assert.deepEqual(db.prepare('PRAGMA table_info(grind_pool_withdrawn)').all().map(row => row.name), ['receipt']);
  const digest = db.prepare('SELECT receipt FROM grind_pool_withdrawn').get()!.receipt;
  assert.notEqual(digest, old.key);
  const insert = db.prepare('INSERT INTO grind_pool_withdrawn(receipt) VALUES (?)');
  for (let i = 0; i < 4095; i++) insert.run('test' + i);
  assert.equal((await request(store, 'POST', old)).status, 409);
  insert.run('last');
  assert.equal(db.prepare('SELECT count(*) n FROM grind_pool_withdrawn').get()!.n, 4096);
  assert.equal(db.prepare('SELECT receipt FROM grind_pool_withdrawn WHERE receipt=?').get(digest), undefined);
});
