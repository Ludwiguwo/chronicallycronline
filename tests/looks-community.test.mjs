import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import express from 'express'
import { accountRouter, openDatabase } from '../server/accounts.mjs'
import 'tsx/esm'
const { lookKind, tierKind, parseEntries } = await import('../src/features/looks/sharing.tsx')
const { template, lookSchema } = await import('../src/features/looks/lookModel.ts')
const { blankList, tierSchema } = await import('../src/features/looks/tierModel.ts')

// Dispatch directly through Express with the same parsed JSON and cookies
// produced by the application middleware. No listener or real network requests.
function client(app) {
  const cookies = {}
  return function call(path, body, method = body ? 'POST' : 'GET') {
    return new Promise((resolve, reject) => {
      const socket = new Socket()
      Object.defineProperty(socket, 'remoteAddress', { value: '127.0.0.1' })
      const req = new IncomingMessage(socket)
      req.method = method
      req.url = path
      req.cookies = { ...cookies }
      req.body = body
      const res = new ServerResponse(req)
      res.end = (chunk) => {
        for (const value of [res.getHeader('set-cookie')].flat().filter(Boolean)) {
          const [name, token] = value.split(';')[0].split('=')
          cookies[name] = decodeURIComponent(token)
        }
        res.emit('finish')
        socket.destroy()
        resolve({ status: res.statusCode, body: chunk ? JSON.parse(chunk.toString()) : null })
        return res
      }
      app.handle(req, res, (error) => reject(error ?? new Error('No matching route')))
    })
  }
}

test(
  'the real account board and sharing endpoints round trip both supported look formats',
  { timeout: 12000 },
  async (t) => {
    const db = openDatabase(':memory:')
    t.after(() => db.close())
    const app = express()
    app.use('/api', accountRouter(db))
    const maker = client(app),
      voter = client(app),
      guest = client(app)
    const register = async (client, name) => {
      const session = await client('/api/register', { name, password: 'temporary test registration' })
      assert.ok(session.body.profile?.id)
    }
    await register(maker, 'Painter')
    await register(voter, 'Viewer')
    const board = blankList()
    board.title = 'New player picks'
    board.rows[0].slots = ['Shai · Talent', 'Agent · Awakening']
    const look = template('Ranger')
    look.photos = [
      'data:image/webp;base64,' +
        readFileSync(new URL('../public/looks/set-0.webp', import.meta.url)).toString('base64'),
    ]
    for (const [kind, data, schema] of [
      [lookKind, look, lookSchema],
      [tierKind, board, tierSchema],
    ]) {
      const base = '/api/board/' + kind
      const post = { data, region: 'EU' }
      assert.equal((await guest(base, post)).status, 401)
      const created = await maker(base, post)
      assert.equal(created.status, 201)
      const id = created.body.id
      const path = base + '/' + id
      const read = async (client) => parseEntries((await client(base + '?region=EU&limit=100')).body.entries, schema)
      const [visitor] = await read(guest)
      assert.deepEqual(visitor.data, data)
      assert.equal(visitor.mine, false)
      assert.equal(visitor.author, 'Painter')
      assert.deepEqual((await guest(base + '?region=NA')).body.entries, [])
      assert.equal((await guest(path + '/like', {})).status, 401)
      assert.deepEqual((await voter(path + '/like', {})).body, { likes: 1, liked: true })
      const [owner] = await read(maker)
      assert.equal(owner.likes, 1)
      assert.equal(owner.mine, true)
      assert.equal(owner.liked, false)
      assert.deepEqual((await voter(path + '/like', {})).body, { likes: 0, liked: false })
      const publicLink = await guest('/api/share', { kind, data })
      assert.equal(publicLink.status, 201)
      assert.equal((await voter(path, {}, 'DELETE')).status, 404)
      assert.equal((await maker(path, {}, 'DELETE')).status, 200)
      assert.deepEqual(await read(guest), [])
      const snapshot = await guest('/api/share/' + publicLink.body.id)
      assert.equal(snapshot.body.kind, kind)
      assert.deepEqual(schema.parse(snapshot.body.data), data)
    }
  },
)

const { authorPath, postPath, boardRequest, readBoard, bookmarkPage, commentBoard, commentSchema } =
  await import('../src/features/looks/communityModel.ts')

test(
  'direct links, creator filters and replies survive a busy board, then respect deletion',
  { timeout: 12000 },
  async (t) => {
    const db = openDatabase(':memory:')
    t.after(() => db.close())
    const app = express()
    app.use('/api', accountRouter(db))
    const maker = client(app),
      voter = client(app),
      guest = client(app)
    const register = async (c, name) =>
      (await c('/api/register', { name, password: 'temporary test registration' })).body.profile
    const owner = await register(maker, 'Designer')
    const other = await register(voter, 'Reader')
    const generated = db.prepare('INSERT INTO entries VALUES (?,?,?,?,?,?)')
    for (const [kind, data, schema] of [
      [lookKind, template('Mystic'), lookSchema],
      [tierKind, blankList(), tierSchema],
    ]) {
      const base = '/api/board/' + kind
      const id = (await maker(base, { region: 'NA', data })).body.id
      const path = boardRequest(kind, { id })
      assert.equal(path, base + '/' + id)
      assert.equal(postPath(kind, id), kind === tierKind ? '/tier-list/view/' + id : '/beauty-album/preset/post-' + id)
      assert.equal(
        authorPath(kind, owner.id),
        (kind === tierKind ? '/tier-list' : '/beauty-album') + '/author/' + owner.id,
      )
      // Move the original beyond the largest public listing without issuing
      // hundreds of writes through the rate-limited posting endpoint.
      const now = Date.now()
      for (let i = 0; i < 520; i++) {
        generated.run(kind + '-test-' + i, other.id, kind, 'NA', JSON.stringify(data), now + i + 1)
      }
      const latest = (await guest(base + '?limit=500')).body.entries
      assert.equal(latest.length, 500)
      assert.equal(
        latest.some((item) => item.id === id),
        false,
      )
      const get = async (filter, auth = guest) => {
        const response = await auth(boardRequest(kind, filter))
        assert.equal(response.status, 200)
        return readBoard(response.body, schema, filter)
      }
      const [post] = await get({ id })
      assert.deepEqual(post.data, data)
      assert.equal(post.mine, false)
      assert.equal((await get({ id }, maker))[0].mine, true)
      assert.deepEqual(await get({ userId: owner.id }), [post])
      assert.deepEqual(await get({ userId: owner.id, region: 'EU' }), [])
      assert.deepEqual(await get({ ids: ['deleted', id] }), [post])
      assert.equal((await get({ ids: [id, latest[0].id] })).length, 2)
      assert.deepEqual(readBoard({ entry: post }, schema, { id: 'different' }), [])
      assert.deepEqual(readBoard({ entries: [post] }, schema, { userId: other.id }), [])
      assert.equal((await guest('/api/board/' + (kind === lookKind ? tierKind : lookKind) + '/' + id)).status, 404)
      assert.deepEqual((await voter(path + '/like', {})).body, { likes: 1, liked: true })
      assert.equal((await get({ id }, voter))[0].liked, true)
      const board = commentBoard(id)
      assert.equal(board, 'looks-chat-' + Buffer.from(id).toString('hex'))
      const chat = '/api/board/' + board
      const note = { region: 'NA', data: { format: 'looks-comment-1', text: '  What inspired this?  ' } }
      assert.equal((await guest(chat, note)).status, 401)
      const reply = await voter(chat, note)
      assert.equal(reply.status, 201)
      const first = readBoard((await guest(chat)).body, commentSchema, {})[0]
      assert.equal(first.data.text, 'What inspired this?')
      assert.equal(first.author, other.name)
      const commentPath = chat + '/' + reply.body.id
      assert.equal((await maker(commentPath, {}, 'DELETE')).status, 404)
      assert.deepEqual((await maker(commentPath + '/like', {})).body, { likes: 1, liked: true })
      assert.equal((await voter(commentPath, {}, 'DELETE')).status, 200)
      assert.equal((await voter(chat, note)).status, 201)
      assert.equal((await maker(path, {}, 'DELETE')).status, 200)
      assert.equal((await guest(path)).status, 404)
      assert.deepEqual((await guest(chat)).body.entries, [])
      assert.equal((await voter(chat, note)).status, 404)
    }
  },
)

test('bookmarks preserve kind and recency, page through all copies and never request an empty filter', () => {
  const keys = ['class-warrior', 'mine-local', 'tier-wizard', ...Array.from({ length: 111 }, (_, i) => 'post-' + i)]
  const selected = bookmarkPage(keys, lookKind, 1)
  assert.equal(selected.total, 113)
  assert.equal(selected.visible[0], 'post-110')
  assert.equal(selected.ids.length, 48)
  assert.equal(selected.pages, 3)
  const last = bookmarkPage(keys, lookKind, 100)
  assert.equal(last.page, 3)
  assert.deepEqual(last.visible.slice(-2), ['mine-local', 'class-warrior'])
  assert.equal(last.ids.length, 15)
  assert.deepEqual(bookmarkPage(keys, tierKind, 1).ids, ['wizard'])
  assert.equal(boardRequest(lookKind, { ids: [] }), null)
  assert.equal(boardRequest(lookKind, { ids: Array(101).fill('a') }), null)
  assert.equal(boardRequest(lookKind, { id: '../../../api' }), null)
  assert.equal(boardRequest(tierKind, { userId: 'unsafe?x=y' }), null)
  assert.equal(boardRequest(tierKind, { id: 'old', region: 'EU' }), '/api/board/class-tiers/old')
  assert.notEqual(commentBoard('a'.repeat(22)), commentBoard('A'.repeat(22)))
  assert.equal(commentBoard('a'.repeat(23)), null)
  for (const text of ['', '  ', 'x'.repeat(801)])
    assert.equal(commentSchema.safeParse({ format: 'looks-comment-1', text }).success, false)
})

const { publishedTierSchema, readCreatorLinks } = await import('../src/features/looks/creatorModel.ts')
const links = {
  youtube: 'https://www.youtube.com/@Mist.River-13',
  discord: 'https://discord.com/users/123456789012345678',
}

test('published channel and profile fields only accept complete URLs on their exact HTTPS origins', () => {
  assert.deepEqual(readCreatorLinks(links), links)
  const id = 'UC' + 'Ab_C-'.repeat(4) + '01'
  assert.deepEqual(readCreatorLinks({ youtube: 'https://youtube.com/channel/' + id + '/' }), {
    youtube: 'https://www.youtube.com/channel/' + id,
  })
  assert.deepEqual(
    readCreatorLinks({ youtube: 'https://youtube.com/@Mist.River-13/', discord: links.discord + '/' }),
    links,
  )
  for (const tail of ['#', '?evil', '/videos', '\\', '/..', '/%2e', '\n', ' ', '#https://another.test', '%00', '?']) {
    assert.equal(readCreatorLinks({ youtube: links.youtube + tail, discord: links.discord + tail }), undefined)
  }
  for (const raw of [
    '',
    null,
    undefined,
    [],
    {},
    123,
    false,
    [links.youtube],
    'javascript:alert(1)',
    'data:text/plain,x',
    'https://discord.gg/example',
    'https://discord.com/invite/server',
    'https://discord.com/users/@me',
    'https://discord.com/users/1234567890123456',
    'https://discord.com/users/' + '1'.repeat(21),
    'https://discord.com/users/' + '0'.repeat(17),
    'https://discord.com/channels/123456789012345678',
    'https://www.discord.com/users/123456789012345678',
    'https://youtube.com/watch?v=abc',
    'https://youtube.com/@-invalid',
    'https://youtu.be/example',
    'https://youtube.com/@ab',
    'https://youtube.com/@' + 'x'.repeat(31),
    'https://youtube.com/channel/' + id.slice(1),
    'https://youtube.com/channel/' + id.toLowerCase(),
    'https://m.youtube.com/@creator',
    'https://www.youtube.com/@a%2fb',
    'https://youtube.com/x/../@creator',
    'https://youtube.com/redirect?q=https://malicious.test',
  ])
    assert.equal(readCreatorLinks({ youtube: raw, discord: raw }), undefined)
  for (const [service, url] of Object.entries(links)) {
    const { host } = new URL(url)
    for (const spoof of [
      url.replace('https', 'http'),
      url.replace('https:', ''),
      url.replace(host, host + ':443'),
      url.replace(host, host + '@elsewhere.invalid'),
      url.replace(host, 'name:pw@' + host),
      url.replace(host, host + '.'),
      url.replace(host, host + '.example'),
      url.replace(host, host.replace('o', 'о')),
      url.replace(host, host + '\n'),
      url.replace(host, 'evil\\' + host),
    ])
      assert.equal(readCreatorLinks({ [service]: spoof }), undefined, spoof)
  }
  assert.deepEqual(readCreatorLinks({ ...links, youtube: 'https://evil.test', unknown: links.youtube }), {
    discord: links.discord,
  })
})

test('tier publication metadata is optional, cannot invalidate older lists, and never enters drafts', async () => {
  const list = blankList('classes')
  list.rows[0].slots.push('Shai')
  const post = { ...list, creatorLinks: links }
  assert.deepEqual(publishedTierSchema.parse(list), list)
  assert.deepEqual(publishedTierSchema.parse(post), post)
  assert.equal(publishedTierSchema.parse({ ...list, creatorLinks: { youtube: 'bad' } }).creatorLinks, undefined)
  assert.deepEqual(tierSchema.parse(post), list)
  const malformed = structuredClone(post)
  malformed.rows[1].slots.push('Shai')
  assert.equal(publishedTierSchema.safeParse(malformed).success, false)
  const { tierRecord } = await import('../src/features/looks/tierModel.ts')
  assert.deepEqual(tierRecord.parse({ id: 'my-copy', updated: Date.now(), list: post }).list, list)
})

test('the creator pages can use a latest cross-region ranking while each post keeps its own links', async (t) => {
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  const app = express()
  app.use('/api', accountRouter(db))
  const maker = client(app),
    guest = client(app)
  const profile = (await maker('/api/register', { name: 'Author', password: 'temporary test registration' })).body
    .profile
  const filter = { userId: profile.id, limit: 1 }
  const latest = async () =>
    readBoard((await guest(boardRequest(tierKind, filter))).body, publishedTierSchema, filter)[0]
  const board = boardRequest(tierKind, {})
  const ranking = blankList('classes')
  ranking.title = 'My list'
  ranking.rows[0].slots.push('Ranger')
  const published = await maker(board, { data: { ...ranking, creatorLinks: links }, region: 'EU' })
  assert.equal(published.status, 201)
  const id = published.body.id
  assert.deepEqual((await latest()).data.creatorLinks, links)
  const newer = await maker(board, { data: ranking, region: 'NA' })
  assert.equal(newer.status, 201)
  assert.equal((await latest()).data.creatorLinks, undefined)
  const earlier = await guest(boardRequest(tierKind, { id }))
  const [detail] = readBoard(earlier.body, publishedTierSchema, { id })
  assert.deepEqual(detail.data.creatorLinks, links)
  const shared = await guest('/api/share', { kind: tierKind, data: tierSchema.parse(detail.data) })
  const snapshot = await guest('/api/share/' + shared.body.id)
  assert.deepEqual(snapshot.body.data, ranking)
  assert.equal((await maker(boardRequest(tierKind, { id: newer.body.id }), {}, 'DELETE')).status, 200)
  assert.deepEqual((await latest()).data.creatorLinks, links)
})

test('reviewed PvE placements publish as editable region-scoped class posts without session metadata', async (t) => {
  const { newSession, toReport } = await import('../src/features/grind/session.ts')
  const { prepareGrindReview, reviewedDraft } = await import('../src/features/looks/grindRankingModel.ts')
  const { filterBoard, withCategory, moveSlot } = await import('../src/features/looks/tierModel.ts')
  const db = openDatabase(':memory:')
  t.after(() => db.close())
  const app = express()
  app.use('/api', accountRouter(db))
  const maker = client(app),
    guest = client(app)
  await maker('/api/register', { name: 'Tracker', password: 'temporary test registration' })
  const spot = 'Ash Forest'
  const samples = ['Ranger', 'Dosa'].map((className, i) => ({
    ...toReport({
      ...newSession('EU'),
      id: 'private-run-' + i,
      className,
      spot,
      spec: 'Succession',
      silver: 89215731 - 7000000 * i,
    }),
    creator: 'https://www.twitch.tv/private_channel',
    at: Date.UTC(2026, 11, 26),
  }))
  const review = prepareGrindReview(samples, true, 'hourly', 1, spot)
  const draft = reviewedDraft(review, 'specs', 'Forest route', true)
  const data = moveSlot(draft, 'Dosa · Succession', 'tier-0', 0)
  assert.deepEqual(data.rows[0].slots, ['Dosa · Succession', 'Ranger · Succession'])
  const board = boardRequest(tierKind, {})
  const get = async (filter) =>
    readBoard((await guest(boardRequest(tierKind, filter))).body, publishedTierSchema, filter)
  assert.deepEqual(await get({ region: 'EU' }), [])
  assert.equal((await guest(board, { region: 'EU', data })).status, 401)
  const created = await maker(board, { region: 'EU', data })
  assert.equal(created.status, 201)
  const id = created.body.id
  await maker(board, { region: 'EU', data: withCategory(data, 'PvP') })
  await maker(board, { region: 'EU', data: withCategory(data, 'PvE', '[Dehkia] Ash Forest') })
  await maker(board, { region: 'NA', data: { ...data, title: 'NA comparison' } })
  const eu = await get({ region: 'EU' })
  assert.equal(eu.length, 3)
  const filtered = filterBoard(eu, { category: 'PvE', query: '', sort: 'Popular', spot, top: 'Dosa', days: 0 })
  assert.deepEqual(
    filtered.map((entry) => entry.id),
    [id],
  )
  assert.deepEqual(filtered[0].data, data)
  const raw = (await guest(boardRequest(tierKind, { id }))).body
  assert.deepEqual(raw.entry.data, data)
  const [detail] = readBoard(raw, publishedTierSchema, { id })
  assert.deepEqual(detail.data, data)
  assert.doesNotMatch(JSON.stringify(raw.entry.data), /private|89215731|82215731|"(creator|seconds|net|trash|at)"/)
  const snapshot = await guest('/api/share', { kind: tierKind, data: detail.data })
  assert.equal(snapshot.status, 201)
  assert.deepEqual((await guest('/api/share/' + snapshot.body.id)).body.data, data)
  assert.deepEqual((await guest(boardRequest('grind', {}))).body.entries, [])
})
