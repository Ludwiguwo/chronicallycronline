import test, { type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { poolRequest, sqlitePool } from '../pool.js';
import { POOL_RULES, type Observation } from '../../shared/pool.js';
import { publish, receipts, startReceipt } from '../../src/grind/poolClient';

const sample: Observation = {
  rules: POOL_RULES, region:'eu', spot:'orc-camp-elvia', minutes:60,
  rate:100, amount:80, trash:18000, items:[[8145, 0]],
};

function browser(t: TestContext) {
  const values = new Map<string,string>();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = {
    get length() { return values.size; },
    key:(i:number) => [...values.keys()][i],
    getItem:(s:string) => values.get(s) ?? null,
    setItem:(s:string, v:string) => { values.set(s,v); },
    removeItem:(s:string) => values.delete(s),
  };
  Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:storage });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else Reflect.deleteProperty(globalThis, 'localStorage');
  });
  return storage;
}

test('lost committed replies survive reload, retry once and withdraw with only the key', async t => {
  browser(t);
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(readFileSync('migrations/0002_pool.sql', 'utf8'));
  db.exec(readFileSync('migrations/0004_pool_withdrawals.sql', 'utf8'));
  const store = sqlitePool(db);
  const count = () => db.prepare('SELECT count(*) AS n FROM grind_pool').get()?.n;
  let loseReply = true;
  const calls: RequestInit[] = [];
  t.mock.method(globalThis, 'fetch', async (url:string, opts:RequestInit) => {
    calls.push(opts);
    const body = (async function* () { yield new TextEncoder().encode(String(opts.body)); })();
    const response = await poolRequest(store, {
      method:String(opts.method), query:new URL(url, 'http://localhost').searchParams,
      type:new Headers(opts.headers).get('Content-Type'), body,
    });
    if (loseReply) throw new Error('lost response');
    return Response.json(response.body, { status:response.status });
  });
  const entry = startReceipt(sample);
  assert.equal(await publish(entry), 'unconfirmed');
  assert.equal(count(), 1);
  assert.deepEqual(receipts('na'), []);
  const [pending] = receipts('eu');
  assert.deepEqual(pending, entry);
  loseReply = false;
  assert.equal(await publish(pending), 'sent');
  assert.equal(count(), 1);
  const [confirmed] = receipts('eu');
  assert.equal(confirmed.pending, false);
  assert.equal(await publish(confirmed), 'invalid');
  loseReply = true;
  assert.equal(await publish(confirmed, true), 'unconfirmed');
  assert.equal(count(), 0);
  assert.deepEqual(receipts('eu'), [{ ...confirmed, withdrawing:true }]);
  loseReply = false;
  assert.equal(await publish(receipts('eu')[0], true), 'removed');
  assert.deepEqual(receipts('eu'), []);
  assert.equal(await publish(pending), 'invalid');
  assert.equal(count(), 0);
  assert.deepEqual(calls.map(c => c.method), ['POST','POST','DELETE','DELETE']);
  for (const c of calls) {
    assert.equal(c.credentials, 'omit');
    assert.equal(c.referrerPolicy, 'no-referrer');
    assert.equal(c.cache, 'no-store');
    assert.deepEqual(JSON.parse(String(c.body)), c.method === 'POST' ? { key:entry.key, sample } : { key:entry.key });
  }
});

test('blocked storage prevents sending, offline withdrawal cancels pending share retries', async t => {
  const storage = browser(t);
  const fetch = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  const blocked = t.mock.method(storage, 'setItem', () => { throw new Error('quota'); });
  assert.equal(await publish(startReceipt(sample)), 'storage');
  assert.equal(fetch.mock.callCount(), 0);
  blocked.mock.restore();
  assert.equal(await publish(startReceipt(sample)), 'unconfirmed');
  const [pending] = receipts('eu');
  assert.equal(await publish(pending, true), 'unconfirmed');
  assert.equal(receipts('eu')[0].pending, false);
  assert.equal(await publish(pending), 'invalid');
  assert.equal(fetch.mock.callCount(), 2);
});

test('late share confirmation cannot restore a receipt withdrawn in another tab', async t => {
  browser(t);
  let confirm!: (response:Response) => void;
  const delayed = new Promise<Response>(resolve => { confirm = resolve; });
  t.mock.method(globalThis, 'fetch', async (_:string, opts:RequestInit) =>
    opts.method === 'POST' ? delayed : Response.json({ ok:true }));
  const sharing = publish(startReceipt(sample));
  const [pending] = receipts('eu');
  assert.equal(await publish(pending, true), 'removed');
  confirm(Response.json({ ok:true }));
  assert.equal(await sharing, 'invalid');
  assert.deepEqual(receipts('eu'), []);
});

test('late success respects withdrawal intent and a new deliberate share gets a new key', async t => {
  browser(t);
  let confirm!: (response:Response) => void;
  const delayed = new Promise<Response>(resolve => { confirm = resolve; });
  const network = t.mock.method(globalThis, 'fetch', async (_:string, opts:RequestInit) =>
    opts.method === 'POST' ? delayed : Response.error());
  const sharing = publish(startReceipt(sample));
  const [pending] = receipts('eu');
  assert.equal(await publish(pending, true), 'unconfirmed');
  confirm(Response.json({ ok:true }));
  assert.equal(await sharing, 'withdrawing');
  assert.equal(await publish(pending), 'invalid');
  assert.equal(network.mock.callCount(), 2);
  network.mock.mockImplementation(async () => Response.json({ ok:true }));
  assert.equal(await publish(receipts('eu')[0], true), 'removed');
  const next = startReceipt(sample);
  assert.notEqual(next.key, pending.key);
  assert.equal(await publish(next), 'sent');
  assert.deepEqual(receipts('eu'), [{ ...next, pending:false }]);
});

test('a conflict on retry keeps the original removal key, a fresh duplicate does not', async t => {
  const storage = browser(t);
  const network = t.mock.method(globalThis, 'fetch', async () => Response.error());
  const original = startReceipt(sample);
  assert.equal(await publish(original), 'unconfirmed');
  storage.setItem(storage.key(0), JSON.stringify({ sample:{ ...sample, trash:123 }, pending:true }));
  network.mock.mockImplementation(async () => new Response(null, { status:409 }));
  assert.equal(await publish(receipts('eu')[0]), 'duplicate');
  assert.equal(await publish(startReceipt(sample)), 'duplicate');
  const [retained] = receipts('eu');
  assert.equal(storage.length, 1);
  assert.equal(retained.key, original.key);
  assert.equal(retained.sample, undefined);
  assert.equal(await publish(retained), 'invalid');
  network.mock.mockImplementation(async () => Response.json({ ok:true }));
  assert.equal(await publish(retained, true), 'removed');
  assert.equal(storage.length, 0);
});
