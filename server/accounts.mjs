import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash } from 'node:crypto'
import { promisify } from 'node:util'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { Router } from 'express'
import { ipKeyGenerator, rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { broadcastRouter } from './broadcast.mjs'
import { workshopFrame } from '../src/companion/workshop.ts'
import { attachWorkshops, initWorkshops } from './workshops.mjs'
import { attachRecords } from './records.mjs'
import { acceptReport } from './grind-reports.mjs'
import { seasonEpoch } from '../src/features/grind/rounds.ts'
import { attachSurvey } from './surveys.mjs'
import { attachPlayers, initPlayerTables, featuredBy } from './players.mjs'
import { attachMarketDelivery } from './market/delivery.mjs'
import { attachGuides, initGuideTables } from './guides.mjs'

const scryptAsync = promisify(scrypt)
const sessionAge = 1000 * 60 * 60 * 24 * 30
const digest = (value) => createHash('sha256').update(value).digest('hex')
const token = (n = 32) => randomBytes(n).toString('base64url')
const shareCookie = 'cc_guest_links'
const sessionCookie = 'cc_session'
const regions = ['EU', 'NA', 'SEA', 'MENA', 'SA', 'KR', 'JP', 'TW', 'RU', 'TH']
const validName = z
  .string()
  .trim()
  .min(2)
  .max(32)
  .regex(/^[\p{L}\p{M}\d_. -]+$/u)
const nameKey = (name) => name.normalize('NFKC').toLowerCase()
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{0,62}$/)
const reject = (res, message, status = 400) => res.status(status).json({ message, error: message })
const tooBig = (value, kilobytes) =>
  value === undefined || Buffer.byteLength(JSON.stringify(value), 'utf8') > kilobytes * 1024
const oauthConfigured = Boolean(
  process.env.DISCORD_CLIENT_ID && process.env.DISCORD_CLIENT_SECRET && process.env.PUBLIC_ORIGIN,
)
const oauthReturn = () => new URL('/api/auth/discord/return', process.env.PUBLIC_ORIGIN).href
const sessionOpts = (req) => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: req.secure || Boolean(process.env.PUBLIC_ORIGIN?.startsWith('https://')),
  path: '/',
})
const profile = (row) =>
  row ? { id: row.id, name: row.name, avatar: row.avatar || undefined, discord: !!row.discord_id } : null
const sessionBody = (db, row) => ({
  profile: profile(row),
  discord: oauthConfigured,
  records: row
    ? db
        .prepare('SELECT key,value,version FROM records WHERE user=?')
        .all(row.id)
        .map((r) => ({ ...r, value: JSON.parse(r.value) }))
    : [],
})
async function derive(password, salt) {
  return scryptAsync(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })
}
export function openDatabase(dataDir) {
  if (dataDir !== ':memory:') mkdirSync(dataDir, { recursive: true, mode: 0o700 })
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite')
  const db = new DatabaseSync(dataDir === ':memory:' ? dataDir : join(dataDir, 'cronline.sqlite'))
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA journal_mode=WAL;
    PRAGMA busy_timeout=4000;
  `)
  return initializeDatabase(db)
}

export function initializeDatabase(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, normalized TEXT NOT NULL UNIQUE,
      hash TEXT, salt TEXT, discord_id TEXT UNIQUE, avatar TEXT, created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS session_expiration ON sessions(expires);
    CREATE TABLE IF NOT EXISTS records (
      user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,value TEXT NOT NULL,version INTEGER NOT NULL,updated INTEGER NOT NULL,PRIMARY KEY(user,key)
    );
    CREATE TABLE IF NOT EXISTS shares (
      id TEXT PRIMARY KEY,user TEXT REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,data TEXT NOT NULL,created INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS guest_shares (
      share TEXT PRIMARY KEY REFERENCES shares(id) ON DELETE CASCADE, owner TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS guest_links_index ON guest_shares(owner);
    CREATE TABLE IF NOT EXISTS entries (
      id TEXT PRIMARY KEY, user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      kind TEXT NOT NULL,region TEXT NOT NULL,data TEXT NOT NULL,created INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS board_index ON entries(kind,region,created DESC);
    CREATE INDEX IF NOT EXISTS board_author ON entries(kind,user,created DESC);
    CREATE INDEX IF NOT EXISTS account_posts ON entries(user,created DESC);
    CREATE TRIGGER IF NOT EXISTS cleanup_looks_discussion AFTER DELETE ON entries WHEN OLD.kind IN ('class-tiers','beauty-album')
    BEGIN DELETE FROM entries WHERE kind='looks-chat-'||lower(hex(OLD.id)); END;
    CREATE TABLE IF NOT EXISTS likes (
      entry TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
      user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,PRIMARY KEY(entry,user)
    );
    CREATE TABLE IF NOT EXISTS favorites (
      subject TEXT NOT NULL,user TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      PRIMARY KEY(subject,user)
    );
    CREATE TABLE IF NOT EXISTS reads (subject TEXT PRIMARY KEY, total INTEGER NOT NULL);
  `)
  initGuideTables(db)
  initPlayerTables(db)
  initWorkshops(db)
  return db
}
export function accountRouter(db, delivery, limits) {
  const router = Router()
  const authLimit = rateLimit({
    store: limits?.auth,
    windowMs: 15 * 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many sign-in requests. Try again in 15 minutes.' },
  })
  // Page views must not consume the posting allowance of a reader or another
  // player on the same connection. Anonymous traffic stays limited by IP.
  const activityKey = (req) => (req.account ? 'account:' + req.account.id : 'guest:' + ipKeyGenerator(req.ip))
  const viewLimit = rateLimit({
    store: limits?.views,
    windowMs: 60 * 1000,
    limit: 180,
    keyGenerator: activityKey,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute before loading more reactions.' },
  })
  const postLimit = rateLimit({
    store: limits?.posts,
    keyGenerator: activityKey,
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Please wait a minute before posting more.' },
  })
  function startSession(req, res, row) {
    const secret = token()
    db.prepare('DELETE FROM sessions WHERE expires<=? OR id=?').run(
      Date.now(),
      digest(req.cookies[sessionCookie] || ''),
    )
    db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(secret), row.id, Date.now() + sessionAge)
    res.cookie(sessionCookie, secret, { ...sessionOpts(req), maxAge: sessionAge })
  }
  router.use((req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    const cookie = req.cookies[sessionCookie]
    if (typeof cookie === 'string')
      req.account = db
        .prepare('SELECT u.* FROM users u JOIN sessions s ON s.user=u.id WHERE s.id=? AND s.expires>?')
        .get(digest(cookie), Date.now())
    next()
  })
  const signedIn = (req, res, next) => (req.account ? next() : reject(res, 'Sign in to use this feature.', 401))
  if (delivery) attachMarketDelivery(router, delivery, { signedIn, postLimit })
  attachSurvey(router, db, signedIn, postLimit)
  router.get('/session', (req, res) => res.json(sessionBody(db, req.account)))
  router.post(['/register', '/login'], authLimit, async (req, res) => {
    const identity = validName.safeParse(req.body?.name)
    if (!identity.success) return reject(res, 'Use 2–32 letters, numbers, spaces, dots, underscores or hyphens.')
    const password = req.body.password
    if (typeof password !== 'string' || password.length < 10 || password.length > 256)
      return reject(res, 'Use a password of 10 to 256 characters.')
    const name = identity.data,
      key = nameKey(name)
    let row = db.prepare('SELECT * FROM users WHERE normalized=?').get(key)
    if (req.path === '/register') {
      if (row) return reject(res, 'That family name is already in use.', 409)
      const salt = token(16),
        hash = await derive(password, salt)
      const id = randomUUID()
      const result = db
        .prepare('INSERT OR IGNORE INTO users (id,name,normalized,hash,salt,created) VALUES (?,?,?,?,?,?)')
        .run(id, name, key, hash.toString('hex'), salt, Date.now())
      if (!result.changes) return reject(res, 'That family name is already in use.', 409)
      row = db.prepare('SELECT * FROM users WHERE id=?').get(id)
    } else {
      const hash = await derive(password, row?.salt ?? token(16))
      if (!row?.hash || !timingSafeEqual(hash, Buffer.from(row.hash, 'hex')))
        return reject(res, 'Check your family name and password.', 401)
    }
    startSession(req, res, row)
    res.json(sessionBody(db, row))
  })
  router.post('/logout', (req, res) => {
    db.prepare('DELETE FROM sessions WHERE id=?').run(digest(req.cookies[sessionCookie] || ''))
    res.clearCookie(sessionCookie, sessionOpts(req)).sendStatus(204)
  })
  router.get('/auth/discord', authLimit, (req, res) => {
    if (!oauthConfigured) return reject(res, 'Discord sign-in is unavailable on this server.', 503)
    const state = token()
    res.cookie('cc_oauth', state, { ...sessionOpts(req), maxAge: 600000 })
    const { delivery: region, remind } = req.query
    if (regions.includes(region)) {
      const target = region + (z.uuid().safeParse(remind).success ? '/' + remind : '')
      res.cookie('cc_market_return', target, { ...sessionOpts(req), maxAge: 600000 })
    } else res.clearCookie('cc_market_return', sessionOpts(req))
    const params = new URLSearchParams({
      client_id: process.env.DISCORD_CLIENT_ID,
      redirect_uri: oauthReturn(),
      scope: 'identify',
      response_type: 'code',
      state,
    })
    res.redirect('https://discord.com/oauth2/authorize?' + params)
  })
  router.get('/auth/discord/return', authLimit, async (req, res) => {
    res.clearCookie('cc_oauth', sessionOpts(req))
    res.clearCookie('cc_market_return', sessionOpts(req))
    const { state, code } = req.query
    if (!oauthConfigured || !state || state !== req.cookies.cc_oauth || typeof code !== 'string')
      return res.redirect('/settings?auth=cancelled')
    try {
      const reply = await fetch('https://discord.com/api/v10/oauth2/token', {
        method: 'POST',
        signal: AbortSignal.timeout(9000),
        body: new URLSearchParams({
          client_id: process.env.DISCORD_CLIENT_ID,
          client_secret: process.env.DISCORD_CLIENT_SECRET,
          grant_type: 'authorization_code',
          code,
          redirect_uri: oauthReturn(),
        }),
      })
      if (!reply.ok) throw new Error('Discord login failed')
      const auth = await reply.json()
      const identity = await fetch('https://discord.com/api/v10/users/@me', {
        signal: AbortSignal.timeout(9000),
        headers: { Authorization: 'Bearer ' + auth.access_token },
      })
      if (!identity.ok) throw new Error('Discord identity failed')
      const user = await identity.json()
      if (!/^\d+$/.test(user.id)) throw new Error('Discord profile missing')
      const avatar = user.avatar
        ? 'https://cdn.discordapp.com/avatars/' + user.id + '/' + user.avatar + '.png?size=128'
        : null
      const name = (String(user.username).slice(0, 23) || 'Adventurer') + '-' + token(4)
      db.prepare(
        'INSERT INTO users (id,name,normalized,discord_id,avatar,created) VALUES (?,?,?,?,?,?) ON CONFLICT(discord_id) DO UPDATE SET avatar=excluded.avatar',
      ).run(randomUUID(), name, nameKey(name), user.id, avatar, Date.now())
      const row = db.prepare('SELECT * FROM users WHERE discord_id=?').get(user.id)
      startSession(req, res, row)
      const [region, remind] = (req.cookies.cc_market_return ?? '').split('/')
      if (regions.includes(region)) {
        const query = new URLSearchParams({ delivery: region })
        if (z.uuid().safeParse(remind).success) query.set('remind', remind)
        return res.redirect('/market-alerts?' + query)
      }
      res.redirect('/settings?auth=ok')
    } catch {
      res.redirect('/settings?auth=failed')
    }
  })
  router.patch('/account', signedIn, (req, res) => {
    const result = validName.safeParse(req.body?.name)
    if (!result.success) return reject(res, 'Choose a valid family name of 2 to 32 characters.')
    const name = result.data
    const saved = db
      .prepare('UPDATE OR IGNORE users SET name=?,normalized=? WHERE id=?')
      .run(name, nameKey(name), req.account.id)
    if (!saved.changes) return reject(res, 'That family name is already in use.', 409)
    res.json({ profile: profile({ ...req.account, name }) })
  })
  router.put('/account/password', signedIn, authLimit, async (req, res) => {
    const { current, password } = req.body ?? {}
    const user = req.account
    if (!user.hash || !user.salt) return reject(res, 'Change your password with your sign-in provider.')
    if (
      typeof current !== 'string' ||
      current.length > 256 ||
      typeof password !== 'string' ||
      password.length < 10 ||
      password.length > 256
    )
      return reject(res, 'Enter your current password and a new password of 10 to 256 characters.')
    if (!timingSafeEqual(await derive(current, user.salt), Buffer.from(user.hash, 'hex')))
      return reject(res, 'Check your current password.', 403)
    if (current === password) return reject(res, 'Choose a different password.')
    const salt = token(16),
      hash = await derive(password, salt)
    if (
      !db
        .prepare('UPDATE users SET hash=?,salt=? WHERE id=? AND hash=?')
        .run(hash.toString('hex'), salt, user.id, user.hash).changes
    )
      return reject(res, 'Your account changed. Please sign in again.', 409)
    db.prepare('DELETE FROM sessions WHERE user=?').run(user.id)
    startSession(req, res, user)
    res.sendStatus(204)
  })
  router.post('/account/logout-others', signedIn, (req, res) => {
    const result = db
      .prepare('DELETE FROM sessions WHERE user=? AND id!=?')
      .run(req.account.id, digest(req.cookies[sessionCookie]))
    res.json({ count: result.changes })
  })
  router.delete('/account', signedIn, (req, res) => {
    if (req.body?.confirm !== 'DELETE') return reject(res, 'Type DELETE to confirm.')
    db.prepare('DELETE FROM users WHERE id=?').run(req.account.id)
    res.clearCookie(sessionCookie, sessionOpts(req)).sendStatus(204)
  })
  const workshopSession = db.prepare('SELECT 1 FROM sessions WHERE id=? AND expires>?')
  router.use(
    '/workshop-broadcast',
    broadcastRouter(Date.now, limits?.workshop, {
      schema: workshopFrame,
      session: (req) => digest(req.cookies[sessionCookie]),
      active: (id) => !!workshopSession.get(id, Date.now()),
    }),
  )
  const refreshWorkshop = attachWorkshops(router, db, { signedIn, postLimit })
  attachRecords(router, db, signedIn, (user, key) => {
    delivery?.store.recordSaved(user, key)
    refreshWorkshop(user, key)
  })
  router.post('/share', postLimit, (req, res) => {
    const { kind, data } = req.body ?? {}
    if (typeof kind !== 'string' || !/^[a-zA-Z0-9.:_-]{1,72}$/.test(kind) || tooBig(data, 450))
      return reject(res, 'Invalid share or over 450 KB.')
    const id = token(15)
    db.prepare('INSERT INTO shares VALUES (?,?,?,?,?)').run(
      id,
      req.account?.id ?? null,
      kind,
      JSON.stringify(data),
      Date.now(),
    )
    if (!req.account) {
      const secret = /^[\w-]{43}$/.test(req.cookies[shareCookie] ?? '') ? req.cookies[shareCookie] : token()
      db.prepare('INSERT INTO guest_shares VALUES (?,?)').run(id, digest(secret))
      res.cookie(shareCookie, secret, { ...sessionOpts(req), maxAge: 365 * 86400000 })
    }
    res.status(201).json({ id })
  })
  router.get('/share/:id', (req, res) => {
    const row = db.prepare('SELECT kind,data FROM shares WHERE id=?').get(req.params.id)
    if (!row) return reject(res, 'This shared link is unavailable.', 404)
    res.json({ kind: row.kind, data: JSON.parse(row.data) })
  })
  router.get('/shares', (req, res) => {
    const items = req.account
      ? db
          .prepare(
            "SELECT id,kind,created,json_extract(data,'$.part') AS part FROM shares WHERE user=? ORDER BY created DESC",
          )
          .all(req.account.id)
      : db
          .prepare(
            "SELECT id,kind,created,json_extract(data,'$.part') AS part FROM shares JOIN guest_shares ON share=id WHERE owner=? ORDER BY created DESC",
          )
          .all(digest(req.cookies[shareCookie] || ''))
    res.json({ items })
  })
  router.delete('/share/:id', (req, res) => {
    const result = req.account
      ? db.prepare('DELETE FROM shares WHERE id=? AND user=?').run(req.params.id, req.account.id)
      : db
          .prepare('DELETE FROM shares WHERE id=? AND id IN (SELECT share FROM guest_shares WHERE owner=?)')
          .run(req.params.id, digest(req.cookies[shareCookie] || ''))
    if (!result.changes) return reject(res, 'Link not found.', 404)
    res.sendStatus(204)
  })
  router.get('/posts', signedIn, (req, res) => {
    const items = db
      .prepare(
        `SELECT e.id,e.kind,e.created,e.region,
      CASE WHEN e.kind='guides' THEN json_extract(e.data,'$.title') END AS title,
      parent.id AS parentId,parent.kind AS parentKind
      FROM entries e LEFT JOIN entries parent
        ON e.kind GLOB 'looks-chat-*' AND parent.id=CAST(unhex(substr(e.kind,12)) AS TEXT)
        AND parent.kind IN ('class-tiers','beauty-album')
      WHERE e.user=? ORDER BY e.created DESC,e.rowid DESC`,
      )
      .all(req.account.id)
    res.json({ items })
  })
  router.param('kind', (req, res, next, kind) =>
    slug.safeParse(kind).success ? next() : reject(res, 'Unsupported board type.'),
  )
  attachGuides(router, db, { signedIn, postLimit, regions })
  attachPlayers(router, db, { signedIn, postLimit })
  const postSelect = `SELECT e.id,e.user AS userId,e.region,e.data,e.created AS createdAt,u.name AS author,${featuredBy},
       (SELECT COUNT(*) FROM likes WHERE entry=e.id) AS likes,
       EXISTS(SELECT 1 FROM likes WHERE entry=e.id AND user=?) AS liked
       FROM entries e JOIN users u ON u.id=e.user WHERE e.kind=?`
  const publicPost = (row, user) => ({
    ...row,
    playerHandle: row.playerHandle ?? undefined,
    liked: !!row.liked,
    mine: row.userId === user,
    data: JSON.parse(row.data),
  })
  router.get('/board/:kind/:id', (req, res) => {
    const user = req.account?.id || ''
    const row = db.prepare(postSelect + ' AND e.id=?').get(user, req.params.kind, req.params.id)
    if (!row) return reject(res, 'This post is no longer available.', 404)
    res.json({ entry: publicPost(row, user) })
  })
  router.get('/board/:kind', (req, res) => {
    const { region, limit, userId, ids } = req.query
    const size = Math.max(1, Math.min(500, Math.floor(Number(limit) || 100)))
    const user = req.account?.id || ''
    let query = postSelect
    const args = [user, req.params.kind]
    if (req.params.kind === 'grind' && req.query.ranked === '1')
      query += " AND json_extract(e.data,'$.unranked') IS NOT 1"
    if (region !== undefined) {
      if (!regions.includes(region)) return reject(res, 'Invalid region.')
      query += ' AND e.region=?'
      args.push(region)
    }
    if (userId !== undefined) {
      if (typeof userId !== 'string' || !/^[a-zA-Z0-9_-]{1,64}$/.test(userId)) return reject(res, 'Invalid author.')
      query += ' AND e.user=?'
      args.push(userId)
    }
    if (ids !== undefined) {
      const list = typeof ids === 'string' ? ids.split(',') : []
      if (!list.length || list.length > 100 || list.some((id) => !/^[a-zA-Z0-9_-]{1,64}$/.test(id)))
        return reject(res, 'Choose up to 100 post IDs.')
      query += ' AND e.id IN (SELECT value FROM json_each(?))'
      args.push(JSON.stringify(list))
    }
    if (req.params.kind==='grind' && req.query.league==='1') {
      if (!region || req.query.ranked!=='1') return reject(res,'Choose a region for ranked sessions.')
      query+=" AND e.created >= ? AND json_extract(e.data,'$.mode') IN ('pve','life')"
      args.push(seasonEpoch)
      const { before, cursor }=req.query
      if (before!==undefined || cursor!==undefined) {
        if (typeof before!=='string' || !/^\d{13}$/.test(before) || typeof cursor!=='string' || !/^[\w-]{1,80}$/.test(cursor))
          return reject(res,'Invalid league page.')
        query+=' AND (e.created < ? OR (e.created = ? AND e.id < ?))'
        args.push(Number(before), Number(before), cursor)
      }
      const records=db.prepare(query+' ORDER BY e.created DESC,e.id DESC LIMIT ?').all(...args,size+1)
      const rows=records.slice(0,size)
      const next = records.length>size?{before:rows.at(-1).createdAt,cursor:rows.at(-1).id}:undefined
      return res.json({entries:rows.map(row=>publicPost(row,user)),next})
    }
    const rows = db.prepare(query + ' ORDER BY e.created DESC,e.rowid DESC LIMIT ?').all(...args, size)
    res.json({ entries: rows.map((row) => publicPost(row, user)) })
  })
  router.post('/board/:kind', signedIn, postLimit, (req, res) => {
    const { region, data } = req.body ?? {}
    if (!regions.includes(region) || tooBig(data, 100) || !data || typeof data !== 'object')
      return reject(res, 'Choose a region and submit a valid entry of up to 100 KB.')
    if (req.params.kind === 'grind') return acceptReport(db, req, res, token(16))
    if (req.params.kind.startsWith('looks-chat-')) {
      const hex = req.params.kind.slice(11)
      const parent = /^[a-f0-9]{44}$/.test(hex) ? Buffer.from(hex, 'hex').toString('utf8') : ''
      if (!db.prepare("SELECT 1 FROM entries WHERE id=? AND kind IN ('class-tiers','beauty-album')").get(parent))
        return reject(res, 'This post is no longer available.', 404)
    }
    const id = token(16)
    db.prepare('INSERT INTO entries VALUES (?,?,?,?,?,?)').run(
      id,
      req.account.id,
      req.params.kind,
      region,
      JSON.stringify(data),
      Date.now(),
    )
    res.status(201).json({ id })
  })
  router.delete('/board/:kind/:id', signedIn, (req, res) => {
    const result = db
      .prepare('DELETE FROM entries WHERE id=? AND kind=? AND user=?')
      .run(req.params.id, req.params.kind, req.account.id)
    if (!result.changes) return reject(res, 'No entry found for this account.', 404)
    res.json({ deleted: true })
  })
  router.post('/board/:kind/:id/like', signedIn, postLimit, (req, res) => {
    const { kind, id } = req.params,
      user = req.account.id
    if (!db.prepare('SELECT 1 FROM entries WHERE id=? AND kind=?').get(id, kind))
      return reject(res, 'Entry not found.', 404)
    const liked = !db.prepare('DELETE FROM likes WHERE entry=? AND user=?').run(id, user).changes
    if (liked) db.prepare('INSERT INTO likes VALUES (?,?)').run(id, user)
    res.json({ liked, likes: db.prepare('SELECT count(*) AS count FROM likes WHERE entry=?').get(id).count })
  })
  router.post(
    '/reaction/:kind',
    (req, res, next) => {
      const limit = req.body?.mode === 'like' ? postLimit : viewLimit
      return limit(req, res, next)
    },
    (req, res) => {
      const { kind } = req.params
      const mode = req.body?.mode
      if (mode === 'like') {
        if (!req.account) return reject(res, 'Sign in to like this guide.', 401)
        if (!db.prepare('DELETE FROM favorites WHERE subject=? AND user=?').run(kind, req.account.id).changes)
          db.prepare('INSERT INTO favorites VALUES (?,?)').run(kind, req.account.id)
      }
      if (mode === 'view')
        db.prepare('INSERT INTO reads VALUES (?,1) ON CONFLICT(subject) DO UPDATE SET total=total+1').run(kind)
      res.json({
        views: db.prepare('SELECT total FROM reads WHERE subject=?').get(kind)?.total ?? 0,
        likes: db.prepare('SELECT COUNT(*) AS count FROM favorites WHERE subject=?').get(kind).count,
        liked: !!db.prepare('SELECT 1 FROM favorites WHERE subject=? AND user=?').get(kind, req.account?.id ?? ''),
      })
    },
  )
  return router
}
