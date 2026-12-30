import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { randomUUID, createHash } from 'node:crypto'
import { createTestHarness } from 'wrangler'

const site = createTestHarness({ workers: [{ configPath: './wrangler.jsonc' }] })
before(async () => {
  await site.listen()
})
after(async () => {
  await site.close()
})

function request(path, method = 'GET', body, cookie, headers = {}) {
  return site.fetch('/api/' + path, {
    method,
    headers: {
      ...(cookie ? { cookie } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body && JSON.stringify(body),
  })
}

test('direct navigation, editor links, immutable assets, OCR and the offline shell use one build', async () => {
  const shell = await readFile('dist/index.html', 'utf-8')
  for (const path of ['/', '/index.html', '/character/default', '/settings?tab=account', '/market/item/16001/0']) {
    const response = await site.fetch(path)
    assert.equal(response.status, 200, path)
    assert.equal(await response.text(), shell)
    assert.match(response.headers.get('Content-Security-Policy'), /script-src 'self'/)
    assert.equal(response.headers.get('Cache-Control'), 'no-cache')
  }
  for (const [, asset] of shell.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)) {
    const res = await site.fetch(asset)
    assert.equal(res.status, 200, asset)
    assert.match(res.headers.get('cache-control'), /immutable/)
    assert.equal((await res.arrayBuffer()).byteLength, (await readFile('dist' + asset)).length)
  }
  for (const path of [
    '/ocr/v7/worker.min.js',
    '/ocr/v7/eng.traineddata.gz',
    '/ocr/v7/tesseract-core-simd-lstm.wasm.js',
    '/offline-worker.js',
  ]) {
    const res = await site.fetch(path)
    assert.equal(res.status, 200, path)
    assert.deepEqual(Buffer.from(await res.arrayBuffer()), await readFile('dist' + path))
  }
})

test('the Worker excludes the private research gallery, database, config and server sources', async () => {
  for (const path of [
    '/docs/reference/index.html',
    '/.data/cronline.sqlite',
    '/.env',
    '/server/accounts.mjs',
    '/src/main.tsx',
    '/wrangler.jsonc',
    '/market-data/EU.bin',
    '/assets/missing.js',
  ]) {
    assert.equal((await site.fetch(path)).status, 404, path)
  }
  const health = await request('health')
  assert.deepEqual(await health.json(), { ok: true })
  const absent = await request('missing')
  assert.equal(absent.status, 404)
  assert.match(absent.headers.get('content-type'), /json/)
  assert.equal((await request('register', 'POST', {}, null, { Origin: 'https://other.invalid' })).status, 403)
  assert.equal((await request('share', 'POST', {}, null, { 'Sec-Fetch-Site': 'cross-site' })).status, 403)
  assert.equal((await request('share', 'POST', {}, null, { 'Content-Type': 'text/plain' })).status, 415)
})

test('empty DELETE streams reach the API while non-JSON writes are still rejected', async () => {
  const remove = (body) =>
    site.fetch('/api/board/grind/example', { method: 'DELETE', body, headers: { 'Content-Type': 'text/plain' } })
  assert.equal((await remove('')).status, 401)
  assert.equal((await remove('untyped')).status, 415)
})

test('account records survive eviction and conflicted batches leave all values intact', async () => {
  const identity = { name: 'Local-' + randomUUID().slice(0, 12), password: randomUUID() }
  const reg = await request('register', 'POST', identity)
  assert.equal(reg.status, 200)
  const raw = reg.headers.get('set-cookie')
  for (const option of ['HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(raw.includes(option))
  const cookie = raw.split(';')[0]
  const userId = (await reg.json()).profile.id
  const records = [
    { key: 'region', version: 0, value: 'EU' },
    { key: 'working', version: 0, value: { memo: 'z'.repeat(360000) } },
    { key: 'example', version: 0, value: 'a'.repeat(220000) },
  ]
  async function save(body) {
    const response = await request('records/batch', 'PUT', { records: body, userId }, cookie)
    await response.arrayBuffer()
    return response
  }
  assert.equal((await save(records)).status, 200)
  assert.equal((await save(records)).status, 200)
  assert.equal(
    (
      await save([
        { key: 'other', value: 33, version: 0 },
        { key: 'region', value: 'NA', version: 0 },
      ])
    ).status,
    409,
  )
  await site.getWorker().evictDurableObject('API', { name: 'community-v1' })
  const result = await request('session', 'GET', undefined, cookie)
  assert.match(result.headers.get('cache-control'), /no-store/)
  const session = await result.json()
  assert.equal(session.profile.id, userId)
  assert.equal(session.records.length, records.length)
  for (const row of records)
    assert.deepEqual(
      session.records.find((rec) => rec.key === row.key),
      { ...row, version: 1 },
    )
  assert.equal((await (await request('session')).json()).profile, null)
  const item = await request('share', 'POST', { kind: 'example', data: { example: true } }, cookie)
  assert.equal(item.status, 201)
  const { id } = await item.json()
  assert.equal((await request('share/' + id)).status, 200)
  const login = await request('login', 'POST', identity)
  assert.equal(login.status, 200)
  const again = login.headers.get('set-cookie').split(';')[0]
  assert.equal((await request('account', 'DELETE', { confirm: 'DELETE' }, again)).status, 204)
  assert.equal((await request('share/' + id)).status, 404)
  assert.equal((await (await request('session', 'GET', undefined, cookie)).json()).profile, null)
})

test('market label archives work without a quote and malformed requests stay regional', async () => {
  const res = await request('market/names/de?region=EU')
  assert.equal(res.status, 200)
  const data = await res.json()
  assert.equal(data.lang, 'de')
  assert.ok(Object.keys(data.names).length > 10000)
  assert.equal((await request('market/catalog?region=unknown')).status, 400)
  assert.equal((await request('market/catalog?region=EU&region=NA')).status, 400)
  assert.equal((await request('market/variants?region=EU&ids=0')).status, 400)
})

test('the old D1 schema supports only receipt-based withdrawal with no new samples', async () => {
  const worker = site.getWorker()
  await worker.applyD1Migrations('DB')
  const { DB } = await worker.getEnv()
  const key = randomUUID().replaceAll('-', '').repeat(2)
  const receipt = createHash('sha256').update(key).digest('hex')
  const count = async (table) => (await DB.prepare('SELECT count(*) AS n FROM ' + table).first()).n
  await DB.prepare(
    "INSERT INTO grind_pool(receipt,region,spot,minutes,rate,amount,trash,items,rules) VALUES(?,'eu','zone',30,0,0,100,'[]',1)",
  )
    .bind(receipt)
    .run()
  assert.equal((await request('grind-pool', 'POST', { key })).status, 410)
  assert.equal((await request('grind-pool', 'DELETE', { key, extra: 1 })).status, 400)
  assert.equal((await request('grind-pool', 'DELETE', { key: 'a'.repeat(64) })).status, 200)
  assert.equal(await count('grind_pool'), 1)
  assert.equal(await count('grind_pool_withdrawn'), 0)
  assert.equal((await request('grind-pool', 'DELETE', { key })).status, 200)
  assert.equal(await count('grind_pool'), 0)
  assert.equal(await count('grind_pool_withdrawn'), 1)
})

test('Workshop links persist through a Worker restart while its independent OBS link can be stopped', async () => {
  for (const path of [
    '/enhancing-simulator/workshop',
    '/enhancing-simulator/costs/sovereign-1',
    '/enhancing-simulator/alchemy-stones/life/5505',
    '/enhancing-simulator/failstack-optimizer?fs=520',
  ]) {
    const response = await site.fetch(path)
    assert.equal(response.status, 200, path)
    assert.match(response.headers.get('content-type'), /html/)
    await response.arrayBuffer()
  }
  const session = await request('register', 'POST', {
    name: 'Smith-' + randomUUID().slice(0, 8),
    password: randomUUID(),
  })
  assert.equal(session.status, 200)
  const cookie = session.headers.get('set-cookie').split(';')[0]
  const userId = (await session.json()).profile.id
  const id = randomUUID(),
    key = 'enhance.lab.journal'
  const value = {
    version: 1,
    entries: [
      {
        id,
        item: 'sovereign-longsword',
        start: 'SEP',
        levels: {
          OCT: { fs: 320, state: 'success', failures: 1, successes: 1, pities: 0 },
        },
      },
    ],
  }
  const result = await request('records/batch', 'PUT', { records: [{ key, value, version: 0 }], userId }, cookie)
  assert.equal(result.status, 200)
  const saved = await request(
    'account/workshop',
    'PUT',
    { userId, revision: null, listed: true, clips: false, ids: [id] },
    cookie,
  )
  assert.equal(saved.status, 201)
  const { publication } = await saved.json()
  await site.getWorker().evictDurableObject('API', { name: 'community-v1' })
  const page = await request('workshops/' + publication.id)
  assert.equal(page.status, 200)
  assert.match(page.headers.get('cache-control'), /no-store/)
  const data = await page.json()
  assert.equal(data.entries[0].levels.OCT.fs, 320)
  assert.ok(!JSON.stringify(data).includes(userId))
  const list = await request('workshops?seed=13')
  assert.equal((await list.json()).cards[0].luck, 'Top 7%')
  const frame = {
    item: 'Sovereign Longsword',
    grade: 'OCT',
    accent: '#ffffff',
    transparent: true,
    compact: true,
    fullSilver: false,
  }
  const create = await request('workshop-broadcast/start', 'POST', { userId, frame }, cookie)
  assert.equal(create.status, 201)
  const channel = await create.json()
  const viewer = () => request('workshop-broadcast', 'GET', undefined, undefined, { 'x-overlay-source': channel.id })
  assert.deepEqual((await (await viewer()).json()).frame, frame)
  const stop = await request('workshop-broadcast/stop', 'POST', { id: channel.id, write: channel.write }, cookie)
  assert.ok(stop.ok)
  assert.equal((await viewer()).status, 404)
  assert.equal((await request('workshops/' + publication.id)).status, 200)
  assert.equal((await request('account', 'DELETE', { confirm: 'DELETE' }, cookie)).status, 204)
  assert.equal((await request('workshops/' + publication.id)).status, 404)
})

test('sign-in rate limits survive a cold start and do not trust forwarded addresses', async () => {
  for (let i = 0; i < 31; i++) {
    const res = await request('login', 'POST', {}, null, { 'X-Forwarded-For': '192.0.2.' + (i + 1) })
    await res.arrayBuffer()
    if (res.status === 429) {
      assert.ok(i >= 25)
      break
    }
    assert.equal(res.status, 400)
    assert.ok(i < 30)
  }
  await site.getWorker().evictDurableObject('API', { name: 'community-v1' })
  const result = await request('login', 'POST', {}, null, { 'X-Forwarded-For': '198.51.100.40' })
  assert.equal(result.status, 429)
  assert.ok(+result.headers.get('Retry-After') > 0)
  assert.equal((await request('health')).status, 200)
})
