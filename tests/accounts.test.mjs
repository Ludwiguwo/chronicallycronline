import { test } from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createApp } from '../server/app.mjs'
import { openDatabase } from '../server/accounts.mjs'
import { parseFeed } from '../server/feed.mjs'

async function harness(t) {
  const db = openDatabase(':memory:')
  const app = createApp({
    db,
    request: async () => {
      throw new Error('test offline')
    },
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.close()
    db.close()
  })
  function client() {
    const cookies = new Map()
    return async function call(path, body, method = body ? 'POST' : 'GET', headers = {}) {
      const cookie = [...cookies.values()].join('; ')
      const response = await fetch('http://127.0.0.1:' + server.address().port + '/api/' + path, {
        method,
        headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
      })
      const set = response.headers.get('set-cookie')
      for (const line of response.headers.getSetCookie()) {
        const pair = line.split(';')[0],
          name = pair.split('=')[0]
        if (pair === name + '=') cookies.delete(name)
        else cookies.set(name, pair)
      }
      return { code: response.status, body: await response.json().catch(() => ({})), cookie: set }
    }
  }
  return { client, db }
}
const user = { name: 'Shadow', password: 'unique test fixture 091' }
test('accounts isolate saved records and refuse stale writes, including after a rename', async (t) => {
  const { client, db } = await harness(t),
    a = client(),
    b = client()
  assert.equal((await a('session')).body.profile, null)
  assert.equal((await a('register', { ...user, password: 'short' })).code, 400)
  const registration = await a('register', user)
  assert.match(registration.cookie, /HttpOnly/)
  assert.match(registration.cookie, /SameSite=Lax/)
  const userId = registration.body.profile.id
  assert.ok(userId)
  assert.notEqual(db.prepare('SELECT hash FROM users WHERE id=?').get(userId).hash, user.password)
  assert.equal((await b('register', { ...user, name: 'SHADOW' })).code, 409)
  const data = { userId, key: 'grind.sessions', value: [{ time: 43 }], version: 0 }
  assert.equal((await a('records', data, 'PUT')).body.version, 1)
  assert.equal((await b('records', data, 'PUT')).code, 401)
  const other = await b('register', { ...user, name: 'Daylight' })
  assert.notEqual(other.body.profile.id, userId)
  assert.equal((await b('records', data, 'PUT')).code, 401)
  assert.deepEqual((await b('session')).body.records, [])
  const conflict = await a('records', { ...data, value: [] }, 'PUT')
  assert.equal(conflict.code, 409)
  assert.deepEqual(conflict.body.server.value, data.value)
  assert.equal((await a('records', { ...data, version: 1 }, 'PUT')).body.version, 2)
  assert.equal((await a('records', { ...data, value: 'a'.repeat(460801) }, 'PUT')).code, 400)
  assert.equal((await a('account', { name: 'Daylight' }, 'PATCH')).code, 409)
  assert.equal((await a('account', { name: 'Evening' }, 'PATCH')).body.profile.name, 'Evening')
  assert.equal((await a('logout', {})).code, 204)
  assert.equal((await a('session')).body.profile, null)
  assert.equal((await a('login', user)).code, 401)
  assert.equal((await a('login', { ...user, name: 'evening' })).body.records[0].version, 2)
  assert.equal((await a('account', { confirm: 'no' }, 'DELETE')).code, 400)
  assert.equal((await a('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records').get().n, 0)
})
test('links can be shared and revoked by owner, public boards accept one like per account', async (t) => {
  const { client } = await harness(t),
    alice = client(),
    bob = client(),
    guest = client()
  const plan = { kind: 'gear', data: { name: 'First loadout', ap: 350 } }
  const link = await guest('share', plan)
  assert.equal(link.code, 201)
  assert.deepEqual((await bob('share/' + link.body.id)).body, plan)
  await alice('register', user)
  await bob('register', { ...user, name: 'Winter' })
  const shared = 'share/' + (await alice('share', plan)).body.id
  assert.equal((await bob(shared, undefined, 'DELETE')).code, 404)
  assert.equal((await alice(shared, undefined, 'DELETE')).code, 204)
  assert.equal((await guest(shared)).code, 404)
  const board = 'board/pve'
  assert.equal((await guest(board, { region: 'EU', data: {} })).code, 401)
  assert.equal((await alice(board, { region: 'XX', data: {} })).code, 400)
  const entry = await alice(board, { region: 'EU', data: { name: 'A training session', minutes: 30 } })
  const path = board + '/' + entry.body.id
  assert.equal((await bob(board + '?region=NA')).body.entries.length, 0)
  assert.equal((await bob(path + '/like', {})).body.likes, 1)
  const mine = (await alice(board + '?region=EU')).body.entries[0]
  assert.equal(mine.likes, 1)
  assert.equal(mine.liked, false)
  assert.equal(mine.mine, true)
  assert.equal((await bob(path + '/like', {})).body.likes, 0)
  assert.equal((await bob(path, undefined, 'DELETE')).code, 404)
  assert.equal((await alice(path, undefined, 'DELETE')).code, 200)
  assert.equal((await guest(board)).body.entries.length, 0)
  assert.equal((await alice('share', plan, 'POST', { origin: 'https://other.invalid' })).code, 403)
})
test('feed failures serve a dated snapshot and invalid upstream links are never published', async (t) => {
  const { client } = await harness(t)
  const get = client()
  for (const type of ['patch', 'events', 'news', 'videos']) {
    const feed = (await get('feed?type=' + type)).body
    assert.ok(feed.items.length >= 20)
    assert.equal(feed.stale, true)
    assert.ok(feed.asOf)
  }
  assert.equal((await get('feed?type=other')).code, 400)
  const html =
    '<a data-boardno="1" href="/News/Notice/Detail?groupContentNo=25"><em class="thum_cate">[Updates]</em><span class="line_clamp">Patch notes</span><span class="date">Dec 24, 2026 (UTC)</span></a>'
  const items = parseFeed(html + html.replace('href="/', 'href="https://other.invalid/'), 'news')
  assert.equal(items.length, 1)
  assert.equal(items[0].title, 'Patch notes')
  assert.equal(items[0].date, '2026-12-24T00:00:00.000Z')
  assert.throws(() => parseFeed('<div>No data</div>', 'events'))
})
test('guest share ownership follows its cookie, survives login and logout, and can be revoked', async (t) => {
  const { client, db } = await harness(t),
    owner = client(),
    other = client()
  const plan = { kind: 'gear', data: { part: 'build', value: 1 } }
  const one = await owner('share', plan),
    two = await owner('share', plan)
  assert.match(one.cookie, /cc_guest_links=.*HttpOnly/)
  assert.equal((await other('shares')).body.items.length, 0)
  assert.equal((await other('share/' + one.body.id, undefined, 'DELETE')).code, 404)
  const items = (await owner('shares')).body.items
  assert.equal(items.length, 2)
  assert.ok(items.every((item) => item.part === 'build'))
  assert.deepEqual(new Set(items.map((item) => item.id)), new Set([one.body.id, two.body.id]))
  await owner('register', user)
  assert.deepEqual((await owner('shares')).body.items, [])
  const signed = await owner('share', plan)
  assert.equal((await owner('shares')).body.items[0].id, signed.body.id)
  await owner('logout', {})
  assert.equal((await owner('share/' + signed.body.id, undefined, 'DELETE')).code, 404)
  assert.equal((await owner('share/' + one.body.id, undefined, 'DELETE')).code, 204)
  assert.equal((await owner('shares')).body.items[0].id, two.body.id)
  assert.equal((await other('share/' + one.body.id)).code, 404)
  assert.equal(db.prepare('SELECT count(*) AS n FROM guest_shares').get().n, 1)
})
test('changing passwords and signing out other browsers invalidate just those sessions', async (t) => {
  const { client } = await harness(t),
    a = client(),
    b = client(),
    c = client()
  const account = await a('register', user)
  await b('login', user)
  await c('register', { ...user, name: 'Unrelated' })
  assert.deepEqual((await a('account/logout-others', {})).body, { count: 1 })
  assert.equal((await b('session')).body.profile, null)
  assert.equal((await a('session')).body.profile.id, account.body.profile.id)
  await b('login', user)
  const password = 'local replacement fixture 92'
  const change = (current, next) => a('account/password', { current, password: next }, 'PUT')
  assert.equal((await change(user.password, 'short')).code, 400)
  assert.equal((await change('invalid', password)).code, 403)
  assert.equal((await change(user.password, user.password)).code, 400)
  const response = await change(user.password, password)
  assert.equal(response.code, 204)
  assert.notEqual(account.cookie, response.cookie)
  assert.equal((await b('session')).body.profile, null)
  assert.equal((await b('login', user)).code, 401)
  assert.equal((await b('login', { ...user, password })).body.profile.id, account.body.profile.id)
  assert.equal((await a('session')).body.profile.id, account.body.profile.id)
  assert.equal((await c('session')).body.profile.name, 'Unrelated')
})
test('post inventory is private, guide likes toggle per account and deletion removes published data', async (t) => {
  const { client } = await harness(t),
    a = client(),
    b = client(),
    visitor = client()
  const reaction = 'reaction/gear-progression'
  assert.equal((await visitor('posts')).code, 401)
  assert.equal((await visitor(reaction, { mode: 'like' })).code, 401)
  assert.deepEqual((await visitor(reaction, { mode: 'view' })).body, { likes: 0, liked: false, views: 1 })
  await a('register', user)
  await b('register', { ...user, name: 'Second' })
  const share = await a('share', { kind: 'example', data: { title: 'loadout' } })
  const post = await a('board/grind', leagueSubmission((await a('session')).body.profile.id))
  const path = 'board/grind/' + post.body.id
  await b(path + '/like', {})
  assert.deepEqual((await b('posts')).body.items, [])
  assert.equal((await a('posts')).body.items[0].id, post.body.id)
  assert.equal((await a(reaction, { mode: 'like' })).body.likes, 1)
  assert.equal((await b(reaction, { mode: 'like' })).body.likes, 2)
  assert.equal((await b(reaction, { mode: 'like' })).body.likes, 1)
  assert.equal((await a('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal((await b('share/' + share.body.id)).code, 404)
  assert.deepEqual((await b('board/grind')).body.entries, [])
  assert.deepEqual((await visitor(reaction, {})).body, { likes: 0, liked: false, views: 1 })
  assert.equal((await a('session')).body.profile, null)
})
test('unavailable feed pages do not masquerade as the first snapshot', async (t) => {
  const { client } = await harness(t),
    read = client()
  for (const q of [
    'news&page=0',
    'news&page=251',
    'patch&page=2',
    'events&page=11',
    'videos&page=31',
    'news&page=3.5',
    'news&page=bad',
  ]) {
    assert.equal((await read('feed?type=' + q)).code, 400, q)
  }
  assert.equal((await read('feed?type=news&page=2')).code, 503)
  assert.equal((await read('feed?type=news&page=1')).body.page, 1)
})
test('publisher languages return their own regional notices and video links when offline', async (t) => {
  const { client } = await harness(t),
    get = client()
  const languages = ['de-DE', 'es-ES', 'fr-FR', 'en-US']
  const titles = new Set()
  for (const locale of languages) {
    const read = async (type, page = 1) => (await get('feed?type=' + type + '&locale=' + locale + '&page=' + page)).body
    const news = await read('news')
    assert.equal(news.locale, locale)
    assert.equal(news.stale, true)
    assert.equal(news.items.length, 24)
    assert.ok(news.items.every((i) => i.date && new URL(i.url).searchParams.get('countryType') === locale))
    titles.add(news.items[0].title)
    const videos = [...(await read('videos')).items, ...(await read('videos', 2)).items]
    assert.equal(new Set(videos.map((i) => i.url)).size, 47)
    assert.equal(
      (await read('events', 2)).items.find((i) => i.url.includes('groupContentNo=9527')).end,
      '2026-01-31T23:59:59Z',
    )
  }
  assert.equal(titles.size, 4)
  assert.equal((await get('feed?type=events&locale=unavailable')).code, 400)
})

const guideData = {
  title: 'New adventures',
  summary: 'Learn how to plan your season.',
  tool: '/market',
  art: 'academy',
  topic: 'Getting Started',
  sources: [487],
  sections: [['Preparation', 'Decide which class to play.']],
}
test('guide publishing checks references, permits only author revisions, and removes linked public content', async (t) => {
  const { client, db } = await harness(t),
    author = client(),
    other = client(),
    guest = client()
  const base = 'board/guides',
    post = { region: 'EU', data: guideData }
  assert.equal((await guest(base, post)).code, 401)
  await author('register', user)
  await other('register', { ...user, name: 'Reader' })
  for (const invalid of [
    { title: '' },
    { art: '../unknown' },
    { tool: 'https://example.org' },
    { sources: [123456789] },
    { sources: [487, 487] },
    { topic: 'Missing' },
    { sections: [] },
    { sections: Array(5).fill(['Heading', 'x'.repeat(3500)]) },
  ]) {
    assert.equal((await author(base, { ...post, data: { ...guideData, ...invalid } })).code, 400)
  }
  const created = await author(base, post)
  assert.equal(created.code, 201)
  const { id, updated } = created.body
  assert.match(id, /^player-[a-f0-9-]+$/)
  const path = base + '/' + id
  const before = await guest(path)
  assert.deepEqual(before.body.data, guideData)
  assert.equal(before.body.mine, false)
  assert.equal((await author(path)).body.mine, true)
  assert.equal((await guest('guides')).body.items[0].title, guideData.title)
  assert.equal((await author('posts')).body.items[0].title, guideData.title)
  const revision = { ...post, base: updated, data: { ...guideData, title: 'Revised advice' } }
  assert.equal((await other(path, revision, 'PUT')).code, 404)
  assert.equal((await other(path, {}, 'DELETE')).code, 404)
  assert.equal((await guest(path, revision, 'PUT')).code, 401)
  assert.equal((await author(path, revision, 'PUT')).code, 200)
  assert.equal((await author(path, revision, 'PUT')).code, 409)
  assert.equal((await guest(path)).body.data.title, 'Revised advice')
  assert.equal((await guest('guides')).body.items.length, 1)
  const reaction = 'reaction/' + id,
    comments = 'board/guide-' + id
  assert.equal((await guest(reaction, { mode: 'view' })).body.views, 1)
  assert.equal((await other(reaction, { mode: 'like' })).body.likes, 1)
  assert.equal((await other(comments, { region: 'NA', data: { text: 'Useful guide' } })).code, 201)
  assert.equal((await guest(comments)).body.entries.length, 1)
  assert.equal((await author(path, {}, 'DELETE')).code, 200)
  assert.equal((await guest(path)).code, 404)
  assert.equal((await guest(reaction, { mode: 'view' })).code, 404)
  assert.equal((await other(comments, { region: 'EU', data: { text: 'Gone' } })).code, 404)
  assert.deepEqual((await guest('guides')).body.items, [])
  for (const name of ['favorites', 'reads', 'entries', 'article_lengths'])
    assert.equal(db.prepare('SELECT count(*) AS n FROM ' + name).get().n, 0)
})
test('account deletion unpublishes guides and their discussion', async (t) => {
  const { client } = await harness(t),
    a = client(),
    b = client()
  await a('register', user)
  await b('register', { ...user, name: 'Reader' })
  const { id } = (await a('board/guides', { region: 'NA', data: guideData })).body
  await b('board/guide-' + id, { region: 'NA', data: { text: 'Thank you' } })
  assert.equal((await b('posts')).body.items.length, 1)
  assert.equal((await a('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal((await b('board/guides/' + id)).code, 404)
  assert.deepEqual((await b('posts')).body.items, [])
})

test('stable public post URLs, author filters and bookmarks resolve before limits, with linked discussion cleanup', async (t) => {
  const { client } = await harness(t),
    artist = client(),
    visitor = client(),
    other = client()
  const userId = (await artist('register', user)).body.profile.id
  await other('register', { ...user, name: 'Reader' })
  const make = async (client, kind, region = 'EU') =>
    (await client('board/' + kind, { region, data: { title: 'An outfit' } })).body.id
  for (const kind of ['beauty-album', 'class-tiers']) {
    const board = 'board/' + kind
    const first = await make(artist, kind)
    const second = await make(artist, kind, 'NA')
    const newest = await make(other, kind)
    const path = board + '/' + first
    await other(path + '/like', {})
    const fromDetails = (await other(path)).body.entry
    assert.equal(fromDetails.id, first)
    assert.equal(fromDetails.author, user.name)
    assert.equal(fromDetails.mine, false)
    assert.equal(fromDetails.userId, userId)
    assert.equal(fromDetails.likes, 1)
    assert.equal(fromDetails.liked, true)
    assert.equal((await artist(path)).body.entry.mine, true)
    assert.equal((await visitor(path)).body.entry.liked, false)
    assert.equal((await other('board/missing/' + first)).code, 404)
    const selected = async (query) => (await visitor(board + '?' + query)).body.entries.map((r) => r.id)
    assert.deepEqual(await selected('limit=1'), [newest])
    assert.deepEqual(await selected('limit=1&userId=' + userId), [second])
    assert.deepEqual(await selected('limit=1&ids=' + first), [first])
    assert.deepEqual(
      await selected('userId=' + userId + '&ids=' + [first, newest, second, first].join(',') + '&region=EU'),
      [first],
    )
    for (const query of [
      'ids=',
      'ids=foo,',
      'ids=test&ids=again',
      'userId=1&userId=2',
      'ids=' + Array(101).fill(first).join(','),
    ]) {
      assert.equal((await visitor(board + '?' + query)).code, 400)
    }
    const comments = 'board/looks-chat-' + Buffer.from(first).toString('hex')
    const body = { region: 'EU', data: { text: 'Can I try the same dyes?' } }
    assert.equal((await other(comments, body)).code, 201)
    assert.equal((await visitor(comments)).body.entries.length, 1)
    const discussion = (await other('posts')).body.items.find((item) => item.kind === comments.slice(6))
    assert.equal(discussion.parentKind, kind)
    assert.equal(discussion.parentId, first)
    assert.equal((await artist(path, {}, 'DELETE')).code, 200)
    assert.equal((await visitor(comments)).body.entries.length, 0)
    assert.equal((await other(comments, body)).code, 404)
    assert.equal((await visitor(path)).code, 404)
  }
})

test('OBS sharing returns only selected fields and orders updates by sequence, with read and write authority separate', async (t) => {
  const { client } = await harness(t),
    sender = client(),
    viewer = client()
  const frame = { elapsed: 52, running: true, accent: 'Jade', fullSilver: false, amounts: { net: 123456, trash: 23 } }
  for (const extra of [
    { notes: 'Private' },
    { character: 'secret' },
    { screenshot: 'abc' },
    { drops: [{ item: 'Stone', quantity: 1, profile: 123 }] },
  ]) {
    assert.equal((await sender('broadcast/start', { frame: { ...frame, ...extra } })).code, 400)
  }
  const issued = await sender('broadcast/start', { frame })
  assert.equal(issued.code, 201)
  const { id, write } = issued.body
  assert.notEqual(id, write)
  const read = () => viewer('broadcast', undefined, 'GET', { 'x-overlay-source': id })
  assert.equal((await viewer('broadcast')).code, 404)
  const message = (await read()).body
  assert.deepEqual(message.frame, frame)
  assert.deepEqual(Object.keys(message).sort(), ['age', 'frame'])
  assert.equal((await viewer('broadcast/update', { id, write: id, frame, sequence: 1 })).code, 404)
  assert.equal((await viewer('broadcast/stop', { id })).code, 404)
  const updated = { elapsed: 70, running: false, accent: 'Rose', fullSilver: true }
  assert.equal((await sender('broadcast/update', { id, write, frame: updated, sequence: 3 })).code, 204)
  assert.equal((await sender('broadcast/update', { id, write, frame, sequence: 2 })).code, 204)
  assert.deepEqual((await read()).body.frame, updated)
  assert.equal((await sender('broadcast/stop', { id, write })).code, 204)
  assert.equal((await read()).code, 404)
  assert.equal((await sender('broadcast/update', { id, write, frame, sequence: 4 })).code, 404)
})
test('stream links expire on inactivity, and after twelve hours of uninterrupted updates', async (t) => {
  const { broadcastRouter } = await import('../server/broadcast.mjs')
  const { maxAge, liveLimit } = await import('../src/companion/broadcast.mjs')
  const { default: express } = await import('express')
  let now = Date.now()
  const server = express()
    .use(
      express.json(),
      broadcastRouter(() => now),
    )
    .listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = 'http://127.0.0.1:' + server.address().port
  const frame = { elapsed: 1, running: false, accent: 'Frost', fullSilver: false }
  const post = (path, input) =>
    fetch(url + '/' + path, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
  const create = async () => await (await post('start', { frame })).json()
  const read = ({ id }) => fetch(url, { headers: { 'x-overlay-source': id } })
  const first = await create()
  now += maxAge
  assert.equal((await read(first)).status, 404)
  const second = await create()
  const end = now + liveLimit
  for (let sequence = 1; now + maxAge - 1 < end; sequence++) {
    now += maxAge - 1
    assert.equal((await post('update', { ...second, frame, sequence })).status, 204)
  }
  now = end
  assert.equal((await read(second)).status, 404)
})

test('community survey returns aggregate counts, supports changes and deletes votes with an account', async (t) => {
  const { client, db } = await harness(t)
  const guest = client(),
    a = client(),
    b = client()
  const poll = (await guest('survey')).body
  const path = 'survey/' + poll.id
  const total = (data) => data.choices.reduce((n, row) => n + row.votes, 0)
  assert.equal(total(poll), 0)
  assert.equal(poll.mine, null)
  assert.equal((await guest(path, { choice: 'weapon' }, 'PUT')).code, 401)
  const { id: userId } = (await a('register', user)).body.profile
  const bob = (await b('register', { ...user, name: 'Friend' })).body.profile.id
  assert.equal((await a(path, { choice: 'weapon', userId: bob }, 'PUT')).code, 401)
  assert.equal((await a('survey/not-current', { choice: 'weapon', userId }, 'PUT')).code, 404)
  assert.equal((await a(path, { choice: 'unknown', userId }, 'PUT')).code, 400)
  const vote = async (choice) => (await a(path, { choice, userId }, 'PUT')).body
  const first = await vote('weapon')
  assert.equal(first.mine, 'weapon')
  assert.equal(total(await vote('weapon')), 1)
  const next = await vote('armor')
  assert.equal(total(next), 1)
  assert.equal(next.choices.find((row) => row.id === 'weapon').votes, 0)
  await b(path, { userId: bob, choice: 'life' }, 'PUT')
  const visible = (await guest('survey')).body
  assert.equal(total(visible), 2)
  assert.equal(visible.mine, null)
  assert.equal((await b('survey')).body.mine, 'life')
  for (const name of [user.name, userId, bob, 'Friend']) assert.equal(JSON.stringify(visible).includes(name), false)
  const cleared = (await a(path, { userId }, 'DELETE')).body
  assert.equal(total(cleared), 1)
  assert.equal(cleared.mine, null)
  await b('account', { confirm: 'DELETE' }, 'DELETE')
  assert.equal(total((await guest('survey')).body), 0)
  assert.equal(db.prepare('SELECT count(*) AS n FROM survey_answers').get().n, 0)
})

test('linked private records commit together, tolerate retries and refuse stale or malformed moves', async (t) => {
  const { client, db } = await harness(t),
    a = client(),
    b = client()
  const userId = (await a('register', user)).body.profile.id
  const put = (records, call = a) => call('records/batch', { userId, records }, 'PUT')
  const keys = ['companion.draft.EU', 'grind.timer.v1', 'companion.unfinished.EU']
  const original = keys.map((key, i) => ({ key, value: { active: i === 0 }, version: 0 }))
  assert.equal((await put(original, b)).code, 401)
  await b('register', { ...user, name: 'Other' })
  assert.equal((await put(original, b)).code, 401)
  for (const bad of [
    [],
    [{}, original[0]],
    [original[0], original[0]],
    [{ ...original[0], version: -1 }],
    [{ ...original[0], value: '€'.repeat(160000) }],
  ]) {
    assert.equal((await put(bad)).code, 400)
  }
  assert.deepEqual((await a('session')).body.records, [])
  const created = await put(original)
  assert.equal(created.code, 200)
  assert.deepEqual(
    created.body.versions,
    keys.map((key) => ({ key, version: 1 })),
  )
  assert.deepEqual((await put(original)).body, created.body)
  const next = original.map(({ key }, i) => ({ key, value: { active: i === 2 }, version: 1 }))
  await a('records', { userId, ...next[1], value: 'edited elsewhere' }, 'PUT')
  const conflict = await put([...next, { key: 'grind.sessions.1', value: [], version: 0 }])
  assert.equal(conflict.code, 409)
  assert.deepEqual(conflict.body.server[1], { key: keys[1], value: 'edited elsewhere', version: 2 })
  assert.deepEqual(conflict.body.server[3], { key: 'grind.sessions.1', version: 0 })
  const state = (await a('session')).body.records
  assert.equal(state.length, 3)
  assert.deepEqual(state.find((r) => r.key === keys[0]).value, original[0].value)
  assert.deepEqual(state.find((r) => r.key === keys[2]).value, original[2].value)
  next[1].version = 2
  const large = next.map((r) => ({ ...r, value: 'x'.repeat(280000) }))
  assert.equal((await put(large)).code, 200)
  assert.deepEqual(
    (await put(large)).body.versions,
    next.map((r) => ({ key: r.key, version: r.version + 1 })),
  )
  const same = db.prepare('SELECT COUNT(*) AS n FROM records WHERE user=? AND length(value)>279999').get(userId)
  assert.equal(same.n, 3)
})
test('batch storage limits apply to the final size and never commit a partial record', async (t) => {
  const { client, db } = await harness(t),
    call = client()
  const userId = (await call('register', user)).body.profile.id
  const put = (records) => call('records/batch', { userId, records }, 'PUT')
  const insert = db.prepare('INSERT INTO records VALUES (?,?,?,?,?)')
  for (let i = 0; i < 27; i++)
    insert.run(userId, 'large' + i, JSON.stringify('a'.repeat(450 * 1024 - 2)), 1, Date.now())
  const large = { key: 'new', value: 'x'.repeat(400 * 1024), version: 0 }
  const small = { key: 'other', value: 1, version: 0 }
  assert.equal((await put([small, large])).code, 413)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records WHERE user=?').get(userId).n, 27)
  assert.equal((await put([small, large, { key: 'large26', version: 1, value: null }])).code, 200)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM records WHERE user=?').get(userId).n, 29)
})

test('guide reads do not limit posting, and writes are limited separately per account or guest network', async (t) => {
  const { client } = await harness(t),
    author = client(),
    other = client(),
    guest = client()
  await author('register', user)
  await other('register', { ...user, name: 'Reader' })
  for (let i = 0; i < 35; i++) {
    assert.equal((await author('reaction/season', { mode: 'view' })).code, 200)
    assert.equal((await guest('reaction/season', { mode: 'view' })).code, 200)
  }
  const post = { region: 'EU', data: guideData }
  assert.equal((await author('board/guides', post)).code, 201)
  for (let i = 1; i < 30; i++) assert.equal((await author('reaction/season', { mode: 'like' })).code, 200)
  assert.equal((await author('board/guides', post)).code, 429)
  assert.equal((await author('reaction/season', { mode: 'view' })).code, 200)
  assert.equal((await other('board/guides', post)).code, 201)
  const share = { kind: 'gear', data: {} }
  for (let i = 0; i < 30; i++) assert.equal((await guest('share', share)).code, 201)
  assert.equal((await client()('share', share)).code, 429)
  assert.equal((await other('share', share)).code, 201)
})

test('player profiles publish reviewed posts only, support renames, and revoke independently of the posts', async (t) => {
  const { client, db } = await harness(t),
    author = client(),
    other = client(),
    guest = client()
  const edit = 'account/showcase',
    pub = 'players/morning-star'
  const { id: userId } = (await author('register', user)).body.profile
  const { id: otherId } = (await other('register', { ...user, name: 'Noon' })).body.profile
  assert.equal((await guest(edit)).code, 401)
  assert.equal((await guest(edit, {}, 'PUT')).code, 401)
  assert.equal((await guest(pub)).code, 404)
  assert.deepEqual((await author(edit)).body, { userId, family: user.name, profile: null, ids: [], choices: [] })
  const guide = (await author('board/guides', { region: 'NA', data: guideData })).body
  const spot = (
    await author('board/grind-spots', { region: 'EU', data: { name: 'Snowy valley', vendor: 'Not part of profile' } })
  ).body
  const hidden = (await author('board/beauty-album', { region: 'EU', data: { title: 'Unselected photo' } })).body
  const comment = (
    await author('board/guide-' + guide.id, { region: 'EU', data: { title: 'Not eligible', text: 'Hi' } })
  ).body
  const foreign = (await other('board/guides', { region: 'NA', data: guideData })).body
  const privateLink = (await author('share', { kind: 'gear', data: { name: 'Private link!' } })).body
  await author('records', { userId, key: 'grind.sessions', value: [{ time: 43 }], version: 0 }, 'PUT')
  const inventory = (await author(edit)).body
  assert.deepEqual(
    inventory.choices.map((p) => p.id),
    [hidden.id, spot.id, guide.id],
  )
  assert.deepEqual(inventory.ids, [])
  const picks = inventory.choices
    .slice(1)
    .reverse()
    .map(({ id, created }) => ({ id, created }))
  const draft = {
    userId,
    family: user.name,
    handle: 'Morning-Star',
    channel: 'https://twitch.tv/STARshine/',
    bio: ' Sailing with friends ',
    className: 'Ranger',
    confirm: 'publish',
    picks,
    revision: null,
  }
  const stranger = { ...draft, userId: otherId, family: 'Noon', picks: [] }
  assert.equal((await other(edit, draft, 'PUT')).code, 401)
  for (const invalid of [
    { handle: 'x' },
    { handle: 'a--b' },
    { handle: '../account' },
    { handle: 'x'.repeat(31) },
    { handle: '-test' },
    { confirm: 'maybe' },
    { className: 'Unknown' },
    { bio: '\u202ehi' },
    { bio: 'a'.repeat(241) },
    { channel: 'https://twitch.tv/redirect' },
    { channel: 'https://www.youtube.com/@account?secret=1' },
    { extra: 'ignore' },
    { picks: [picks[0], picks[0]] },
    { picks: Array.from({ length: 13 }, (_, i) => ({ id: 'm' + i, created: 1 })) },
  ]) {
    assert.equal((await author(edit, { ...draft, ...invalid }, 'PUT')).code, 400, JSON.stringify(invalid))
  }
  for (const post of [foreign, comment, privateLink, { id: guide.id, updated: 1 }]) {
    assert.equal(
      (await author(edit, { ...draft, picks: [{ id: post.id, created: post.updated ?? 1 }] }, 'PUT')).code,
      409,
    )
  }
  assert.equal((await guest(pub)).code, 404)
  const saved = await author(edit, draft, 'PUT')
  assert.equal(saved.code, 201)
  const { revision } = saved.body.profile
  assert.ok(revision)
  assert.deepEqual(saved.body.ids, [guide.id, spot.id])
  const publicView = (await guest(pub)).body
  assert.deepEqual(publicView, {
    family: user.name,
    handle: 'morning-star',
    channel: 'https://www.twitch.tv/starshine',
    className: 'Ranger',
    bio: 'Sailing with friends',
    posts: inventory.choices.slice(1).reverse(),
    mine: false,
  })
  assert.equal((await author('players/MORNING-Star')).body.mine, true)
  assert.equal((await guest('board/guides/' + guide.id)).body.playerHandle, 'morning-star')
  assert.equal((await guest('board/grind-spots/' + spot.id)).body.entry.playerHandle, 'morning-star')
  assert.equal((await guest('board/beauty-album/' + hidden.id)).body.entry.playerHandle, undefined)
  assert.equal((await other(edit, stranger, 'PUT')).code, 409)
  assert.equal((await author(edit, draft, 'PUT')).code, 409)
  const update = { ...draft, revision, handle: 'new-address', picks: picks.slice(0, 1) }
  assert.equal(
    (await author(edit, { ...update, picks: [...picks, { id: foreign.id, created: foreign.updated }] }, 'PUT')).code,
    409,
  )
  assert.deepEqual((await guest(pub)).body, publicView)
  await author('account', { name: 'Cloudy' }, 'PATCH')
  assert.equal((await author(edit, update, 'PUT')).code, 409)
  assert.equal((await guest(pub)).body.family, 'Cloudy')
  const next = await author(edit, { ...update, family: 'Cloudy' }, 'PUT')
  assert.equal(next.code, 200)
  const current = next.body.profile.revision
  assert.notEqual(current, revision)
  assert.equal((await guest(pub)).code, 404)
  assert.equal((await guest('board/grind-spots/' + spot.id)).body.entry.playerHandle, undefined)
  assert.equal((await other(edit, stranger, 'PUT')).code, 201)
  assert.equal((await guest(pub)).body.family, 'Noon')
  const remove = { userId, revision: current, confirm: 'unpublish' }
  assert.equal((await author(edit, { ...remove, revision }, 'DELETE')).code, 409)
  assert.equal((await other(edit, remove, 'DELETE')).code, 401)
  assert.equal((await author(edit, { ...remove, confirm: '' }, 'DELETE')).code, 400)
  assert.equal((await author(edit, remove, 'DELETE')).code, 200)
  assert.equal((await guest('players/new-address')).code, 404)
  assert.equal((await guest('board/guides/' + guide.id)).code, 200)
  assert.equal((await guest('board/guides/' + guide.id)).body.playerHandle, undefined)
  assert.equal((await author('session')).body.records.length, 1)
  await other('account', { confirm: 'DELETE' }, 'DELETE')
  assert.equal((await guest(pub)).code, 404)
  assert.equal(db.prepare('SELECT count(*) n FROM player_picks').get().n, 0)
})
test('selected guides follow public updates and deletion removes links without adding later posts', async (t) => {
  const { client } = await harness(t),
    author = client(),
    guest = client()
  const userId = (await author('register', user)).body.profile.id
  const post = { region: 'EU', data: guideData }
  const { id, updated } = (await author('board/guides', post)).body
  const draft = {
    userId,
    family: user.name,
    handle: 'legacy',
    channel: '',
    bio: '',
    className: '',
    confirm: 'publish',
    picks: [{ id, created: updated }],
    revision: null,
  }
  const edit = 'account/showcase',
    pub = 'players/legacy'
  const { profile } = (await author(edit, draft, 'PUT')).body
  const article = 'board/guides/' + id
  assert.equal(
    (await author(article, { ...post, data: { ...guideData, title: 'A newer guide' }, base: updated }, 'PUT')).code,
    200,
  )
  assert.equal((await author(edit, { ...draft, revision: profile.revision }, 'PUT')).code, 409)
  await author('board/guides', post)
  assert.deepEqual(
    (await guest(pub)).body.posts.map((p) => p.title),
    ['A newer guide'],
  )
  assert.equal((await author(article, {}, 'DELETE')).code, 200)
  assert.deepEqual((await guest(pub)).body.posts, [])
  assert.deepEqual((await author(edit)).body.ids, [])
  assert.equal((await author('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal((await guest(pub)).code, 404)
})

function leagueSubmission(userId, key = 'public-report') {
  return {
    region: 'EU',
    userId,
    submittedAt: Date.now(),
    data: {
      key,
      v: 1,
      spot: 'Tshira Ruins',
      mode: 'pve',
      seconds: 3600,
      className: 'Warrior',
      spec: '',
      level: 62,
      exp: 0,
      expBonus: 0,
      trash: 10,
      kills: 42,
      net: 125000,
    },
  }
}
test('league publication checks the signed-in player and device time while accepting historical private sessions', async (t) => {
  const { client } = await harness(t)
  const author = client()
  const userId = (await author('register', user)).body.profile.id
  const body = leagueSubmission(userId)
  const post = (values) => author('board/grind', { ...body, ...values })
  for (const wrong of [undefined, 'not-me']) assert.equal((await post({ userId: wrong })).code, 401)
  for (const offset of [-181000, 181000]) {
    const { code, body } = await post({ submittedAt: Date.now() + offset })
    assert.equal(code, 409)
    assert.equal(body.code, 'clock')
  }
  for (const submittedAt of [null, undefined, '12:00', Date.now() + 0.5])
    assert.equal((await post({ submittedAt })).code, 400)
  for (const invalid of [
    { spot: '' },
    { seconds: 0 },
    { net: null },
    { className: 'Example' },
    { creator: 'https://example.com/' },
  ]) {
    assert.equal((await post({ data: { ...body.data, ...invalid } })).code, 400)
  }
  assert.equal((await author('posts')).body.items.length, 0)
  const submittedAt = Date.now() - 167000
  const result = await post({
    submittedAt,
    data: {
      ...body.data,
      date: Date.UTC(2020, 0, 1),
      notes: 'Private',
      character: 'Private',
      loot: [1],
      id: 'personal',
    },
  })
  assert.equal(result.code, 201)
  const entry = (await author('board/grind/' + result.body.id)).body.entry
  assert.deepEqual(entry.data, body.data)
  assert.equal('submittedAt' in entry, false)
  assert.ok(entry.createdAt > submittedAt + 150000)
})

test('league retries reuse one immutable public report per author and region', async (t) => {
  const { client } = await harness(t)
  const a = client(),
    b = client()
  const first = leagueSubmission((await a('register', user)).body.profile.id)
  const second = leagueSubmission((await b('register', { ...user, name: 'Friend' })).body.profile.id)
  const created = await a('board/grind', first)
  const retry = await a('board/grind', { ...first, submittedAt: Date.now() })
  assert.equal(created.code, 201)
  assert.equal(retry.code, 200)
  assert.equal(retry.body.id, created.body.id)
  const changed = await a('board/grind', { ...first, data: { ...first.data, net: -400 } })
  assert.equal(changed.code, 409)
  assert.equal((await b('board/grind', second)).code, 201)
  assert.equal((await a('board/grind', { ...first, region: 'NA' })).code, 201)
  assert.equal((await a('board/grind?region=EU')).body.entries.length, 2)
  assert.equal((await a('board/grind?region=NA')).body.entries.length, 1)
  assert.equal((await a('board/grind/' + created.body.id, undefined, 'DELETE')).code, 200)
  assert.equal((await a('board/grind', first)).code, 201)
})

test('unranked submissions stay public and never displace ranked posts before a query limit', async (t) => {
  const { client } = await harness(t)
  const a = client(),
    visitor = client()
  const userId = (await a('register', user)).body.profile.id
  const body = leagueSubmission(userId, 'eligible')
  const ranked = await a('board/grind', body)
  const unranked = { ...leagueSubmission(userId, 'excluded'), unranked: true, submittedAt: undefined }
  assert.equal((await a('board/grind', { ...unranked, unranked: 'true' })).code, 400)
  const created = await a('board/grind', unranked)
  assert.equal(created.code, 201)
  const all = await visitor('board/grind?region=EU')
  assert.equal(all.body.entries.length, 2)
  const post = all.body.entries.find((entry) => entry.id === created.body.id)
  assert.deepEqual(post.data, { ...unranked.data, unranked: true })
  const filtered = await visitor('board/grind?ranked=1&region=EU&limit=1')
  assert.deepEqual(
    filtered.body.entries.map((e) => e.id),
    [ranked.body.id],
  )
  assert.equal((await a('board/grind', { ...unranked, unranked: false, submittedAt: Date.now() })).code, 409)
  assert.equal((await a('board/grind/' + created.body.id, undefined, 'DELETE')).code, 200)
  assert.equal((await visitor('board/grind?region=EU')).body.entries.length, 1)
})
test('competitive reports paginate equal posting times, isolate regions and reject mismatched lists', async(t)=>{
 const {client,db}=await harness(t),author=client(),guest=client()
 const userId=(await author('register',user)).body.profile.id
 const url='board/grind?league=1&ranked=1&region=EU&limit=2'
 const publish=(key,league,options={})=>{
   const body=leagueSubmission(userId,key)
   return author('board/grind',{...body,data:{...body.data,league},...options})
 }
 const drop={key:'67ab044069c0',quantity:10,value:88200}
 const bonuses={rate:152.5,amount:350,agris:4000,agrisOn:true,buffs:['scroll1','tent4']}
 const score={silver:88200,drops:[drop],bonuses}
 for(const invalid of [{...bonuses,buffs:['custom-abc']},{...bonuses,buffs:['scroll1','scroll1']},{...bonuses,rate:10001},{...bonuses,character:'hidden'}]){
   assert.equal((await publish('invalid-bonuses',{...score,bonuses:invalid})).code,400)
 }
 for(const invalid of [{...score,silver:1},{...score,drops:[{...drop,key:'441137842222'}]},
   {silver:200000001,drops:[{...drop,quantity:1,value:200000001}]},{silver:0},{...score,drops:[{...drop,key:'private data'}]}])
   assert.equal((await publish('rejected',invalid)).code,400)
 for(const id of ['one','two','three','four','five'])assert.equal((await publish(id,score)).code,201)
 assert.equal((await publish('na',score,{region:'NA'})).code,201)
 assert.equal((await publish('unranked',score,{unranked:true})).code,201)
 db.prepare("UPDATE entries SET created=? WHERE kind='grind'").run(Date.UTC(2026,11,30,11))
 const collected=[]
 let next=''
 do{
   const {code,body}=await guest(url+next)
   assert.equal(code,200)
   assert.ok(body.entries.length<=2)
   for(const e of body.entries){
    assert.deepEqual(e.data.league,score)
    assert.equal(e.region,'EU')
    assert.equal(e.mine,false)
    collected.push(e.data.key)
   }
   next=body.next?'&'+new URLSearchParams(body.next):''
 }while(next&&collected.length<9)
 assert.deepEqual(collected.sort(),['five','four','one','three','two'])
 assert.equal((await guest(url+'&before=100')).code,400)
 assert.equal((await guest('board/grind?league=1&ranked=1')).code,400)
 const all=(await guest('board/grind?region=EU')).body.entries
 assert.ok(!all.find(e=>e.data.key==='unranked').data.league)
})

test('Workshop publishes only visible, selected grades and revokes removed items atomically', async (t) => {
  const { client, db } = await harness(t),
    owner = client(),
    visitor = client(),
    other = client()
  const userId = (await owner('register', user)).body.profile.id
  const otherId = (await other('register', { ...user, name: 'Reader' })).body.profile.id
  const first = crypto.randomUUID(),
    second = crypto.randomUUID()
  const clip = 'https://youtu.be/abcde12345_'
  const result = { state: 'success', failures: 1, successes: 1, pities: 0, fs: 320, clip }
  const sword = { id: first, item: 'sovereign-longsword', start: 'SEP', levels: { OCT: result } }
  sword.levels.TET = { ...result, fs: 157 }
  const privateItem = { id: second, item: 'stone-life', start: 'Polished', levels: {} }
  const journalKey = 'enhance.lab.journal'
  const write = (key, value, version = 0) => owner('records', { userId, key, value, version }, 'PUT')
  const store = (entries, version) => write(journalKey, { version: 1, entries }, version)
  assert.equal((await store([sword, privateItem], 0)).code, 200)
  await write('enhance.lab.edits', {
    'sovereign:OCT': { method: 'cron', fs: 315, excluded: 'hidden' },
    'sovereign:TET': { fs: 157 },
  })
  await write('enhance.lab.prices.EU', { memory: 17777711 })
  const body = { userId, revision: null, ids: [first], listed: false, clips: false }
  const put = (config) => owner('account/workshop', config, 'PUT')
  assert.equal((await visitor('account/workshop', body, 'PUT')).code, 401)
  assert.equal((await other('account/workshop', body, 'PUT')).code, 401)
  assert.equal((await other('account/workshop', { ...body, userId: otherId }, 'PUT')).code, 409)
  assert.equal((await put({ ...body, ids: [first, first] })).code, 400)
  const initial = await put(body)
  assert.equal(initial.code, 201)
  const p = initial.body.publication
  const path = 'workshops/' + p.id
  assert.equal((await visitor('workshops')).body.count, 0)
  const page = (await visitor(path)).body
  assert.equal(page.entries.length, 1)
  assert.equal(page.entries[0].levels.OCT.fs, 320)
  assert.equal(page.edits['sovereign:OCT'].fs, 315)
  for (const key of [userId, first, second, 'stone-life', '17777711', 'hidden', 'clip', 'TET', p.revision])
    assert.equal(JSON.stringify(page).includes(key), false, key)
  assert.equal((await put(body)).code, 409)
  const listed = await put({ ...body, revision: p.revision, listed: true, clips: true })
  const revision = listed.body.publication.revision
  assert.equal(listed.body.publication.id, p.id)
  assert.equal((await visitor(path)).body.entries[0].levels.OCT.clip, clip)
  const directory = (await visitor('workshops?order=random&limit=5&seed=2')).body
  assert.deepEqual(
    directory.cards.map((c) => [c.count, c.attempts, c.levels, c.luck]),
    [[1, 2, 1, 'Top 7%']],
  )
  assert.equal((await visitor('workshops?order=asc')).body.count, 1)
  assert.equal((await visitor('workshops?order=desc&offset=1')).body.cards.length, 0)
  assert.equal((await visitor('workshops?limit=500')).code, 400)
  assert.equal((await other('account/workshop', { userId, revision }, 'DELETE')).code, 401)
  const edit = { ...sword, archived: 123456789, levels: { OCT: { ...result, failures: 3 } } }
  assert.equal((await store([edit, privateItem], 1)).code, 200)
  assert.equal((await visitor('workshops')).body.cards[0].attempts, 4)
  assert.equal(JSON.stringify((await visitor(path)).body).includes('123456789'), false)
  const update = await put({ ...body, revision, rotate: true, listed: true })
  const next = update.body.publication
  assert.notEqual(next.id, p.id)
  assert.equal((await visitor(path)).code, 404)
  assert.equal((await owner('account/workshop', { userId, revision }, 'DELETE')).code, 409)
  assert.equal((await store([privateItem], 2)).code, 200)
  assert.equal((await visitor('workshops/' + next.id)).code, 404)
  assert.equal((await store([sword, privateItem], 3)).code, 200)
  assert.equal((await owner('account/workshop')).body.publication, null)
  const pub = (await put(body)).body.publication
  assert.equal((await owner('account/workshop', { userId, revision: pub.revision }, 'DELETE')).code, 200)
  assert.equal((await visitor('workshops/' + pub.id)).code, 404)
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM workshops').get().n, 0)
  const last = (await put(body)).body.publication
  assert.equal((await owner('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal((await visitor('workshops/' + last.id)).code, 404)
})

test('Workshop OBS frames are independently revocable, time limited and require the starting account for updates', async (t) => {
  const { client } = await harness(t),
    first = client(),
    second = client(),
    guest = client()
  const userId = (await first('register', user)).body.profile.id
  await second('register', { ...user, name: 'Reader' })
  const prefix = 'workshop-broadcast'
  const frame = {
    item: 'Sovereign Longsword',
    grade: 'OCT',
    accent: '#f2bb64',
    transparent: false,
    compact: false,
    fullSilver: false,
    attempts: { count: 2, state: 'success' },
    pity: { failed: 1, limit: 75 },
    stack: 320,
    odds: 0.035475,
    spend: 13640000000,
    luck: 'Top 7%',
  }
  assert.equal((await guest(prefix + '/start', { frame, userId })).code, 401)
  assert.equal((await second(prefix + '/start', { frame, userId })).code, 401)
  for (const extra of [
    { userId },
    { clip: 'https://example.com' },
    { inventory: [] },
    { pity: { failed: 75, limit: 1 } },
    { grade: '<script>' },
  ])
    assert.equal((await first(prefix + '/start', { frame: { ...frame, ...extra }, userId })).code, 400)
  const result = await first(prefix + '/start', { frame, userId })
  assert.equal(result.code, 201)
  const { id, write, expires } = result.body
  assert.ok(expires > Date.now() && expires <= Date.now() + 12 * 3600 * 1000)
  const read = (key = id) => guest(prefix, null, 'GET', { 'x-overlay-source': key })
  assert.deepEqual((await read()).body.frame, frame)
  assert.equal((await guest('broadcast', null, 'GET', { 'x-overlay-source': id })).code, 404)
  assert.equal((await read(write)).code, 404)
  const edit = { id, write, sequence: 2, frame: { ...frame, stack: 343 } }
  assert.equal((await second(prefix + '/update', edit)).code, 404)
  assert.equal((await first(prefix + '/update', { ...edit, write: id })).code, 404)
  assert.equal((await first(prefix + '/update', edit)).code, 204)
  assert.equal((await first(prefix + '/update', { ...edit, sequence: 1, frame })).code, 204)
  assert.equal((await read()).body.frame.stack, 343)
  assert.equal((await first(prefix + '/stop', { id, write })).code, 204)
  assert.equal((await read()).code, 404)
  const sibling = client()
  assert.equal((await sibling('login', user)).code, 200)
  const another = await first(prefix + '/start', { frame, userId })
  const otherSession = await sibling(prefix + '/start', { frame, userId })
  assert.equal((await sibling(prefix + '/update', { ...edit, ...another.body })).code, 404)
  assert.equal((await first('account/logout-others', {})).code, 200)
  assert.equal((await read(otherSession.body.id)).code, 404)
  assert.equal((await read(another.body.id)).code, 200)
  assert.equal((await first('logout', {})).code, 204)
  assert.equal((await read(another.body.id)).code, 404)
  assert.equal((await first('login', user)).code, 200)
  assert.equal((await first(prefix + '/update', { ...edit, ...another.body })).code, 404)
  const next = await first(prefix + '/start', { frame, userId })
  assert.equal((await first('account', { confirm: 'DELETE' }, 'DELETE')).code, 204)
  assert.equal((await read(next.body.id)).code, 404)
})
