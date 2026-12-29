import test from 'node:test'
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { openDatabase } from '../server/accounts.mjs'
import { createApp } from '../server/app.mjs'
import { deliveryConfig, discordMessage, sendDiscord } from '../server/market/discord.mjs'
import { activeRules } from '../server/market/delivery-store.mjs'
import { createMarketDelivery } from '../server/market/delivery.mjs'

const config = { origin: 'https://test.invalid', token: 'not-a-real-bot' }
const start = Date.UTC(2026, 11, 29, 14, 30)
const minute = 60000
const discordId = '123456789012345678'
const channelId = '987654321012345678'
const rule = {
  uid: 'market-1',
  kind: 'priceBelow',
  target: 100000,
  enabled: true,
  id: 16001,
  sid: 0,
  name: 'Untrusted display text',
  firedAt: 1234,
  firedValue: 999,
  last: 100,
  checkedAt: 1,
  reminder: { dueAt: 2 },
}
const quote = {
  id: 16001,
  sid: 0,
  name: 'Black Stone',
  basePrice: 92000,
  totalTrades: 120,
  currentStock: 12,
  lastSoldTime: start - minute,
}
const success = (json) => new Response(JSON.stringify(json), { headers: { 'Content-Type': 'application/json' } })
const channel = (id = discordId) => success({ id: channelId, type: 1, recipients: [{ id }] })
function fixture(t) {
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  const people = []
  const record = (user, key, value) =>
    db
      .prepare('INSERT OR REPLACE INTO records(user,key,value,version,updated) VALUES(?,?,?,1,?)')
      .run(user, key, JSON.stringify(value), state.now)
  const addPlayer = (rules = [rule], locale = 'en-US') => {
    const id = randomUUID()
    const recipient = String(BigInt(discordId) + BigInt(people.length))
    people.push(id)
    db.prepare('INSERT INTO users(id,name,normalized,discord_id,created) VALUES(?,?,?,?,?)').run(
      id,
      'Ranger ' + people.length,
      id,
      recipient,
      start,
    )
    record(id, 'market.alerts.EU', rules)
    record(id, 'navigation.locale', locale)
    return id
  }
  const state = {
    now: start,
    stale: false,
    variants: [quote],
    queue: [],
    calls: [],
    messages: [],
    rooms: [],
    fail: false,
  }
  const source = (data) => ({ data, stale: state.stale, asOf: state.asOf ?? state.now, source: 'Test' })
  const market = {
    variants: async (region, ids) => {
      state.calls.push({ region, ids })
      if (state.fail) throw Error('Regional outage')
      if (state.onQuote) await state.onQuote()
      return source(state.variants.filter((v) => ids.includes(v.id)))
    },
    feed: async (region, name) => {
      assert.equal(name, 'queue')
      if (state.fail) throw Error('Queue outage')
      return source(state.queue)
    },
  }
  const request = async (url, init) => {
    assert.equal(init.redirect, 'error')
    assert.equal(init.headers.Authorization, 'Bot ' + config.token)
    const body = JSON.parse(init.body)
    if (url === 'https://discord.com/api/v10/users/@me/channels') {
      state.rooms.push(body.recipient_id)
      if (state.onChannel) await state.onChannel()
      return channel(body.recipient_id)
    }
    assert.equal(url, 'https://discord.com/api/v10/channels/' + channelId + '/messages')
    state.messages.push(body)
    return state.response?.() ?? success({ id: '123' })
  }
  const settings = { db, market, config, now: () => state.now, request }
  const delivery = createMarketDelivery(settings)
  return { state, db, market, delivery, settings, addPlayer, record, request }
}
test('Discord configuration requires an HTTPS origin and separate bot credentials', () => {
  const env = {
    DISCORD_CLIENT_ID: 'test',
    DISCORD_CLIENT_SECRET: 'fixture',
    DISCORD_MARKET_BOT_TOKEN: config.token,
    PUBLIC_ORIGIN: config.origin,
  }
  assert.deepEqual(deliveryConfig(env), config)
  for (const key of Object.keys(env)) assert.equal(deliveryConfig({ ...env, [key]: '' }), undefined)
  for (const origin of [
    'http://example.org',
    'https://user:pass@example.org',
    'https://example.org/other',
    'https://example.org?q=1',
    'garbage',
  ])
    assert.equal(deliveryConfig({ ...env, PUBLIC_ORIGIN: origin }), undefined)
})
test('browser data supplies only enabled and unique rule definitions, never previous notification state', () => {
  assert.deepEqual(activeRules([rule, { ...rule, uid: 'clone' }, { ...rule, enabled: false }]), [
    { id: 16001, uid: 'market-1', enabled: true, sid: 0, kind: 'priceBelow', target: 100000 },
  ])
  const invalid = [
    { enabled: false },
    { id: 0 },
    { sid: 100 },
    { kind: 'constructor' },
    { target: 0 },
    { uid: '../path' },
  ]
  assert.deepEqual(activeRules(invalid.map((bad) => ({ ...rule, ...bad }))), [])
  assert.deepEqual(activeRules(Array(41).fill(rule)), [])
})
test('bot cannot address another user or a group and checks consent again after opening a channel', async () => {
  for (const room of [
    { type: 3, id: channelId, recipients: [{ id: discordId }] },
    { type: 1, id: channelId, recipients: [{ id: channelId }] },
    { type: 1, id: 'invalid', recipients: [{ id: discordId }] },
  ]) {
    const calls = []
    await assert.rejects(
      sendDiscord({
        config,
        recipient: discordId,
        current: () => true,
        request: async (url) => {
          calls.push(url)
          return success(room)
        },
      }),
      { reason: 'blocked' },
    )
    assert.equal(calls.length, 1)
  }
  let granted = true
  assert.equal(
    await sendDiscord({
      config,
      recipient: discordId,
      current: () => granted,
      request: async () => {
        granted = false
        return channel()
      },
    }),
    false,
  )
})
test('server delivery waits for opt-in and fresh exact market data, persists across restarts and localizes the observed sale', async (t) => {
  const { db, state, delivery, settings, addPlayer } = fixture(t),
    user = addPlayer([rule], 'de-DE')
  await delivery.tick()
  assert.deepEqual(state.calls, [])
  delivery.store.enable(user, 'EU')
  state.stale = true
  await delivery.tick()
  state.stale = false
  state.asOf = start - 60 * minute
  await delivery.tick()
  state.asOf = start
  state.variants = [{ ...quote, sid: 1 }]
  await delivery.tick()
  assert.equal(state.messages.length, 0)
  state.variants = [quote]
  await Promise.all([delivery.tick(), delivery.tick()])
  assert.equal(state.messages.length, 1)
  const [dm] = state.messages
  assert.deepEqual(dm.allowed_mentions, { parse: [] })
  assert.equal(dm.enforce_nonce, true)
  assert.match(dm.embeds[0].fields[0].name, /Schwarzstein/)
  assert.match(dm.embeds[0].fields[0].value, /92\.000 Silber/)
  assert.ok(
    dm.embeds[0].fields[0].value.includes('Letzter Verkauf <t:' + Math.floor(quote.lastSoldTime / 1000) + ':f>'),
  )
  assert.deepEqual(state.rooms, [discordId])
  assert.doesNotMatch(JSON.stringify(dm), /Untrusted|market-1|999999|not-a-real-bot/)
  const { regions, matches } = delivery.store.details(user, 'EU')
  assert.equal(regions[0].lastSent, start)
  assert.equal(matches.length, 1)
  const link = new URL(dm.components[0].components[0].url)
  assert.equal(link.origin, config.origin)
  assert.equal(link.pathname, '/market-alerts')
  assert.equal(link.searchParams.get('delivery'), 'EU')
  assert.equal(link.searchParams.get('remind'), matches[0].eventId)
  assert.deepEqual(matches[0].match, { value: 92000, lastSoldTime: quote.lastSoldTime, at: start })
  const restarted = createMarketDelivery(settings)
  state.now += minute
  state.asOf = state.now
  await restarted.tick()
  assert.equal(state.messages.length, 1)
  assert.equal(restarted.store.schedule(user, 'EU', matches[0].eventId, 5), true)
  state.fail = true
  state.now += 4 * minute
  await restarted.tick()
  assert.equal(state.messages.length, 1)
  state.now += minute
  await restarted.tick()
  assert.equal(state.messages.length, 2)
  assert.match(state.messages[1].embeds[0].fields[0].name, /Erinnerung/)
  assert.match(state.messages[1].embeds[0].fields[0].value, /92\.000 Silber/)
  assert.notEqual(state.messages[1].nonce, dm.nonce)
  await restarted.tick()
  assert.equal(state.messages.length, 2)
  assert.equal(restarted.store.details(user, 'EU').matches[0].remindAt, null)
  db.prepare('DELETE FROM users WHERE id=?').run(user)
  for (const table of ['dm_regions', 'dm_rules', 'dm_matches'])
    assert.equal(db.prepare('SELECT count(*) n FROM ' + table).get().n, 0)
})
test('two subscribers share a regional request, while each sale, queue or threshold uses a separate baseline', async (t) => {
  const { state, delivery, record, addPlayer } = fixture(t)
  const changing = { ...rule, kind: 'sold', uid: 'sales' }
  const listing = { ...rule, kind: 'queue', uid: 'register' }
  const first = addPlayer([rule, changing, listing])
  const second = addPlayer([changing])
  delivery.store.enable(first, 'EU')
  delivery.store.enable(second, 'EU')
  state.queue = [{ name: quote.name, id: 16001, sid: 0, liveAt: start + 120000 }]
  await delivery.tick()
  assert.deepEqual(state.calls, [{ region: 'EU', ids: [16001] }])
  assert.equal(state.messages.length, 1)
  assert.equal(state.messages[0].embeds[0].fields.length, 2)
  assert.ok(state.messages[0].embeds[0].fields.some((f) => f.value.includes('New registration')))
  state.now += 2 * minute
  state.variants = [{ ...quote, totalTrades: 121 }]
  await delivery.tick()
  assert.equal(state.messages.length, 3)
  assert.equal(state.calls.length, 2)
  assert.equal(delivery.store.details(second, 'EU').matches.length, 1)
  const secondEvent = delivery.store.details(second, 'EU').matches[0].eventId
  assert.equal(delivery.store.schedule(first, 'EU', secondEvent, 5), false)
  assert.equal(delivery.store.schedule(second, 'NA', secondEvent, 5), false)
  assert.equal(delivery.store.schedule(second, 'EU', secondEvent, 5), true)
  record(second, 'market.alerts.EU', [{ ...changing, enabled: false }])
  state.now += 6 * minute
  await delivery.tick()
  assert.equal(delivery.store.details(second, 'EU').matches.length, 0)
  assert.equal(state.messages.length, 3)
})
test('reminder cancellation and opt-out while a request is pending prevent delivery', async (t) => {
  const { state, delivery, addPlayer } = fixture(t),
    user = addPlayer()
  delivery.store.enable(user, 'EU')
  await delivery.tick()
  const id = delivery.store.details(user, 'EU').matches[0].eventId
  assert.equal(delivery.store.schedule(user, 'EU', id, 5), true)
  assert.equal(delivery.store.schedule(user, 'EU', id, 0), true)
  state.now += 10 * minute
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  delivery.store.schedule(user, 'EU', id, 5)
  state.now += 6 * minute
  state.onChannel = () => delivery.store.disable(user, 'EU')
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  assert.deepEqual(delivery.store.details(user, 'EU'), { matches: [], regions: [] })
  delete state.onChannel
  delivery.store.enable(user, 'EU')
  state.onQuote = () => delivery.store.disable(user, 'EU')
  await delivery.tick()
  assert.equal(state.messages.length, 1)
})
test('rate limits defer the same message and a blocked DM pauses checks until an explicit reset', async (t) => {
  const { state, delivery, addPlayer } = fixture(t),
    user = addPlayer()
  delivery.store.enable(user, 'EU')
  state.response = () => new Response(JSON.stringify({ retry_after: 100 }), { status: 429 })
  await delivery.tick()
  assert.equal(delivery.store.details(user, 'EU').regions[0].problem, 'retrying')
  state.now += minute
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  delete state.response
  state.now += minute
  await delivery.tick()
  assert.equal(state.messages.length, 2)
  assert.equal(state.messages[1].nonce, state.messages[0].nonce)
  const event = delivery.store.details(user, 'EU').matches[0].eventId
  delivery.store.schedule(user, 'EU', event, 5)
  state.response = () => new Response(null, { status: 403 })
  state.now += 6 * minute
  await delivery.tick()
  assert.equal(delivery.store.details(user, 'EU').regions[0].problem, 'blocked')
  assert.equal(delivery.store.schedule(user, 'EU', event, 5), false)
  const before = state.calls.length
  state.now += 2 * minute
  await delivery.tick()
  assert.equal(state.calls.length, before)
  assert.equal(state.messages.length, 3)
  delete state.response
  delivery.store.enable(user, 'EU')
  await delivery.tick()
  assert.equal(state.messages.length, 4)
  assert.equal(delivery.store.details(user, 'EU').regions[0].problem, null)
})

test('delivery HTTP routes require the current linked account, explicit action and a matching sent event', async (t) => {
  const { db, settings, market } = fixture(t)
  const app = createApp({ db, market, deliveryOptions: settings })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const base = 'http://127.0.0.1:' + server.address().port + '/api/'
  function browser() {
    let cookie = ''
    return async (path, body, method = body ? 'PUT' : 'GET') => {
      const response = await fetch(base + path, {
        method,
        headers: { 'content-type': 'application/json', cookie },
        body: body ? JSON.stringify(body) : undefined,
      })
      if (response.headers.has('set-cookie')) cookie = response.headers.get('set-cookie').split(';')[0]
      return { code: response.status, body: await response.json().catch(() => ({})) }
    }
  }
  const guest = browser(),
    first = browser(),
    second = browser()
  const path = 'market-delivery/EU'
  assert.deepEqual((await guest(path)).body, { linked: false, available: true, regions: [], matches: [] })
  assert.equal((await guest(path, { confirm: 'enable' })).code, 401)
  const registration = await first('register', { name: 'Cloudy', password: randomUUID() }, 'POST')
  const userId = registration.body.profile.id
  const body = { userId, confirm: 'enable' }
  assert.equal((await first(path, body)).code, 403)
  const otherId = (await second('register', { name: 'Sunny', password: randomUUID() }, 'POST')).body.profile.id
  db.prepare('UPDATE users SET discord_id=? WHERE id=?').run(discordId, userId)
  db.prepare('UPDATE users SET discord_id=? WHERE id=?').run('223456789012345678', otherId)
  assert.equal((await first(path, { ...body, recipient: '333456789012345678' })).code, 400)
  assert.equal((await first('market-delivery/other', body)).code, 400)
  assert.equal((await second(path, body)).code, 401)
  assert.equal((await first(path, { ...body, confirm: 'later' })).code, 400)
  assert.equal((await first('records', { userId, key: 'market.alerts.EU', version: 0, value: [rule] })).code, 200)
  assert.equal((await first(path)).body.regions.length, 0)
  assert.equal((await first(path, body)).body.regions[0].region, 'EU')
  await app.locals.marketDelivery.tick()
  const listed = (await first(path)).body
  assert.equal(listed.matches.length, 1)
  assert.doesNotMatch(JSON.stringify(listed), /123456789012345678|recipient|not-a-real-bot|dispatchId|market-1/)
  const id = listed.matches[0].eventId
  assert.deepEqual((await guest(path)).body.matches, [])
  assert.deepEqual((await second(path)).body.matches, [])
  const remind = path + '/reminders/' + id
  assert.equal((await first(remind)).code, 404)
  assert.equal((await first(remind, { userId, minutes: 9 })).code, 400)
  assert.equal((await second(remind, { userId: otherId, minutes: 5 })).code, 404)
  assert.equal((await first(remind, { userId, minutes: 5 })).body.matches[0].remindAt, start + 5 * minute)
  assert.equal((await first(remind, { userId, minutes: 0 })).body.matches[0].remindAt, null)
  // A conflicting batch must leave both the saved rules and delivery intact.
  const pause = { key: 'market.alerts.EU', version: 1, value: [{ ...rule, enabled: false }] }
  assert.equal(
    (await first('records/batch', { userId, records: [pause, { key: 'unrelated', version: 2, value: 1 }] })).code,
    409,
  )
  assert.equal((await first(path)).body.matches[0].eventId, id)
  assert.equal((await first('records/batch', { userId, records: [pause] })).code, 200)
  assert.equal(db.prepare('SELECT count(*) n FROM dm_matches WHERE user=?').get(userId).n, 0)
  assert.equal((await first('records', { ...pause, userId, version: 2, value: [rule] })).code, 200)
  assert.equal((await first(remind, { userId, minutes: 5 })).code, 404)
  assert.equal((await first(path, { userId, confirm: 'disable' }, 'DELETE')).body.regions.length, 0)
  assert.equal((await first(remind, { userId, minutes: 5 })).code, 404)
})
test('unconfigured hosts skip the entire poll even for a previously subscribed database', async (t) => {
  const { delivery, settings, state, addPlayer } = fixture(t)
  delivery.store.enable(addPlayer(), 'EU')
  const offline = createMarketDelivery({ ...settings, config: null })
  assert.equal(offline.available, false)
  offline.start()
  await offline.tick()
  await offline.stop()
  assert.deepEqual(state.calls, [])
  assert.deepEqual(state.rooms, [])
})
test('message templates disable mentions, use host-only links and keep multiple matches within Discord limits', async () => {
  const events = Array.from({ length: 40 }, () => ({
    eventId: randomUUID(),
    dispatchId: randomUUID(),
    rule: { ...rule, name: '@everyone [Example](https://unknown.invalid) ' + '.'.repeat(250) },
    match: { at: start, value: 90000 },
    reminder: false,
  }))
  const message = await discordMessage({
    events,
    region: 'EU',
    family: '@here',
    locale: 'en-US',
    origin: config.origin,
  })
  assert.equal(message.embeds[0].fields.length, 5)
  assert.match(message.embeds[0].title, /\+35/)
  assert.deepEqual(message.allowed_mentions.parse, [])
  assert.doesNotMatch(JSON.stringify(message), /@everyone|@here/)
  assert.ok(message.components[0].components.every((button) => new URL(button.url).origin === config.origin))
  assert.ok(JSON.stringify(message).length < 6000)
})

test('read-only history hides a paused or replaced rule before the next poll', async (t) => {
  const { db, state, delivery, record, addPlayer } = fixture(t)
  const user = addPlayer()
  delivery.store.enable(user, 'EU')
  await delivery.tick()
  const sent = delivery.store.details(user, 'EU').matches[0]
  assert.equal(delivery.store.schedule(user, 'EU', sent.eventId, 5), true)
  record(user, 'market.alerts.EU', [{ ...rule, target: 110000 }])
  const total = () => db.prepare('SELECT total_changes() n').get().n
  const before = total()
  assert.deepEqual(delivery.store.details(user, 'EU').matches, [])
  assert.equal(total(), before)
  state.now += 6 * minute
  state.fail = true
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  assert.equal(db.prepare('SELECT count(*) n FROM dm_matches').get().n, 0)
})

test('old match links cannot renew expired history, even between retention passes', async (t) => {
  const { state, delivery, addPlayer } = fixture(t)
  const user = addPlayer()
  delivery.store.enable(user, 'EU')
  await delivery.tick()
  const id = delivery.store.details(user, 'EU').matches[0].eventId
  state.now += 7 * 86400000 + 1
  assert.deepEqual(delivery.store.details(user, 'EU').matches, [])
  assert.equal(delivery.store.schedule(user, 'EU', id, 5), false)
})

test('an outage cannot release stale alerts or late reminders on restart', async (t) => {
  const { db, state, delivery, addPlayer, settings } = fixture(t)
  const user = addPlayer()
  delivery.store.enable(user, 'EU')
  state.response = () => new Response(null, { status: 503 })
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  delete state.response
  state.now += 16 * minute
  const restarted = createMarketDelivery(settings)
  await restarted.tick()
  assert.equal(state.messages.length, 1)
  assert.equal(db.prepare('SELECT count(*) n FROM dm_matches').get().n, 0)
  assert.equal(restarted.store.details(user, 'EU').regions[0].problem, 'failed')
  state.now += minute
  state.variants = [{ ...quote, basePrice: 120000 }]
  await restarted.tick()
  state.now += minute
  state.variants = [quote]
  await restarted.tick()
  assert.equal(state.messages.length, 2)
  const id = restarted.store.details(user, 'EU').matches[0].eventId
  assert.equal(restarted.store.schedule(user, 'EU', id, 5), true)
  state.now += 66 * minute
  await restarted.tick()
  assert.equal(state.messages.length, 2)
  assert.equal(restarted.store.details(user, 'EU').matches[0].remindAt, null)
  state.now += 8 * 86400000
  const offline = createMarketDelivery({ ...settings, config: null })
  offline.start()
  await offline.stop()
  assert.equal(db.prepare('SELECT count(*) n FROM dm_matches').get().n, 0)
})

test('an explicit reminder keeps a seven-day-old match only until delivery or cancellation', async (t) => {
  const { state, delivery, addPlayer } = fixture(t)
  const user = addPlayer()
  delivery.store.enable(user, 'EU')
  await delivery.tick()
  const id = delivery.store.details(user, 'EU').matches[0].eventId
  state.now += 7 * 86400000 - minute
  assert.equal(delivery.store.schedule(user, 'EU', id, 15), true)
  state.now += 2 * minute
  assert.equal(delivery.store.details(user, 'EU').matches[0].eventId, id)
  assert.equal(delivery.store.details(user, 'EU').matches[0].canReschedule, false)
  assert.equal(delivery.store.schedule(user, 'EU', id, 1440), false)
  assert.equal(delivery.store.schedule(user, 'EU', id, 0), true)
  assert.deepEqual(delivery.store.details(user, 'EU').matches, [])
  state.now += 15 * minute
  await delivery.tick()
  assert.equal(state.messages.length, 1)
})

test('the send-time check drops overdue quotes even if a channel opened successfully', async (t) => {
  const { state, delivery, addPlayer } = fixture(t)
  delivery.store.enable(addPlayer(), 'EU')
  state.onChannel = () => {
    state.now += 20 * minute
  }
  await delivery.tick()
  assert.equal(state.messages.length, 0)
})

test('a rate-limited digest stays bounded without losing a requested reminder', async (t) => {
  const { db, state, delivery, addPlayer } = fixture(t)
  const changing = Array.from({ length: 40 }, (_, i) => ({
    ...rule,
    uid: 'price-' + i,
    id: quote.id + i,
    kind: 'stockChange',
  }))
  const user = addPlayer(changing)
  delivery.store.enable(user, 'EU')
  const updateStock = async (count) => {
    state.now += minute
    state.variants = changing.map(({ id }) => ({ ...quote, id, currentStock: count }))
    await delivery.tick()
  }
  await updateStock(1)
  await updateStock(2)
  const id = delivery.store.details(user, 'EU').matches[0].eventId
  assert.equal(delivery.store.schedule(user, 'EU', id, 60), true)
  for (const n of [3, 4, 5]) await updateStock(n)
  assert.equal(delivery.store.details(user, 'EU').matches.length, 101)
  state.response = () => new Response(JSON.stringify({ retry_after: 300 }), { status: 429 })
  for (const n of [6, 7, 8]) await updateStock(n)
  assert.equal(db.prepare('SELECT count(*) n FROM dm_matches WHERE sentAt IS NULL').get().n, 40)
  assert.equal(delivery.store.details(user, 'EU').matches[0].eventId, id)
  assert.equal(delivery.store.details(user, 'EU').matches[0].remindAt, start + 62 * minute)
})

test('a registration that is already live cannot appear as a new queue alert after a retry', async (t) => {
  const { state, delivery, addPlayer } = fixture(t)
  const user = addPlayer([{ ...rule, kind: 'queue' }])
  delivery.store.enable(user, 'EU')
  state.queue = [{ name: quote.name, id: quote.id, sid: 0, liveAt: start + minute }]
  state.response = () => new Response(null, { status: 503 })
  await delivery.tick()
  delete state.response
  state.now += 2 * minute
  await delivery.tick()
  assert.equal(state.messages.length, 1)
  assert.deepEqual(delivery.store.details(user, 'EU').matches, [])
})
