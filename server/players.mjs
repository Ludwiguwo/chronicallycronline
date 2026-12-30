import { transaction } from './transaction.mjs'
import { randomUUID } from 'node:crypto'
import { featuredPost, playerHandle, publishPlayer, unpublishPlayer } from '../src/data/player-model.mjs'

export function initPlayerTables(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS player_pages (
      user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      handle TEXT UNIQUE NOT NULL, className TEXT NOT NULL, bio TEXT NOT NULL,
      channel TEXT NOT NULL, revision TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS player_picks (
      user TEXT NOT NULL REFERENCES player_pages(user) ON DELETE CASCADE,
      entry TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE,
      position INTEGER NOT NULL, UNIQUE(user,position)
    )
  `)
}

// Only chosen posts link back to a public page, never the rest of the author's activity.
export const featuredBy = `(SELECT p.handle FROM player_picks k JOIN player_pages p ON p.user=k.user
  WHERE k.entry=e.id AND k.user=e.user) AS playerHandle`
const fail = (res, message, status = 400) => res.status(status).json({ message })
const summary = `SELECT e.id,e.kind,e.region,e.created,
   CASE WHEN e.kind='grind-spots' THEN json_extract(e.data,'$.name') ELSE json_extract(e.data,'$.title') END AS title
   FROM entries e`
const kinds = `e.kind IN ('guides','class-tiers','beauty-album','grind-spots')`
function summaries(rows) {
  return rows.flatMap((row) => {
    const post = featuredPost.safeParse(row)
    return post.success ? [post.data] : []
  })
}

export function attachPlayers(router, db, { signedIn, postLimit }) {
  const page = db.prepare('SELECT handle,className,bio,channel,revision FROM player_pages WHERE user=?')
  const owner = db.prepare('SELECT user FROM player_pages WHERE handle=?')
  const publicPage = db.prepare(`SELECT p.user,u.name AS family,p.handle,p.className,p.bio,p.channel
    FROM player_pages p JOIN users u ON u.id=p.user WHERE p.handle=?`)
  const available = db.prepare(summary + ' WHERE e.user=? AND ' + kinds + ' ORDER BY e.created DESC,e.rowid DESC')
  const selected = db.prepare(
    summary +
      ' JOIN player_picks k ON k.entry=e.id AND k.user=e.user WHERE k.user=? AND ' +
      kinds +
      ' ORDER BY k.position',
  )
  const post = db.prepare(summary + ' WHERE e.id=? AND e.user=? AND ' + kinds)
  const account = db.prepare('SELECT name FROM users WHERE id=?')
  const save = db.prepare(`INSERT INTO player_pages(user,handle,className,bio,channel,revision) VALUES (?,?,?,?,?,?)
    ON CONFLICT(user) DO UPDATE SET handle=excluded.handle, className=excluded.className, bio=excluded.bio,
    channel=excluded.channel, revision=excluded.revision`)
  const removePicks = db.prepare('DELETE FROM player_picks WHERE user=?')
  const addPick = db.prepare('INSERT INTO player_picks(user,entry,position) VALUES (?,?,?)')
  const stale = 'This profile changed elsewhere. Reload it before making more changes.'
  function own(userId) {
    const current = page.get(userId)
    return {
      userId,
      family: account.get(userId).name,
      profile: current ?? null,
      ids: current ? summaries(selected.all(userId)).map((row) => row.id) : [],
      choices: summaries(available.all(userId)),
    }
  }
  router.get('/players/:handle', (req, res) => {
    const key = playerHandle.safeParse(req.params.handle)
    const result = key.success && publicPage.get(key.data)
    if (!result) return fail(res, 'This public profile is unavailable.', 404)
    const { user, ...fields } = result
    const workshop = db.prepare('SELECT id FROM workshops WHERE user=? AND listed=1').get(user)?.id
    res.json({ ...fields, workshop, mine: req.account?.id === user, posts: summaries(selected.all(user)) })
  })
  router.get('/account/showcase', signedIn, (req, res) => res.json(own(req.account.id)))
  router.put('/account/showcase', signedIn, postLimit, (req, res) => {
    const checked = publishPlayer.safeParse(req.body)
    if (!checked.success) return fail(res, checked.error.issues[0].message)
    const { userId, family, revision, handle, bio, className, channel, picks } = checked.data
    if (userId !== req.account.id) return fail(res, 'Your account changed. Please sign in again.', 401)
    const problem = transaction(db, () => {
      if (account.get(userId)?.name !== family || (page.get(userId)?.revision ?? null) !== revision) return stale
      const reservation = owner.get(handle)
      if (reservation && reservation.user !== userId) return 'That profile address is taken. Choose another address.'
      for (const pick of picks) {
        const match = featuredPost.safeParse(post.get(pick.id, userId))
        if (!match.success || match.data.created !== pick.created)
          return 'A selected post changed or is unavailable. Reload your posts and review the selection.'
      }
      save.run(userId, handle, className, bio, channel, randomUUID())
      removePicks.run(userId)
      picks.forEach((p, i) => addPick.run(userId, p.id, i))
    })
    if (problem) return fail(res, problem, 409)
    res.status(revision ? 200 : 201).json(own(userId))
  })
  router.delete('/account/showcase', signedIn, (req, res) => {
    const checked = unpublishPlayer.safeParse(req.body)
    if (!checked.success) return fail(res, 'Confirm that you want to unpublish this profile.')
    const { userId, revision } = checked.data
    if (userId !== req.account.id) return fail(res, 'Your account changed. Please sign in again.', 401)
    if (!db.prepare('DELETE FROM player_pages WHERE user=? AND revision=?').run(userId, revision).changes)
      return fail(res, stale, 409)
    res.json(own(userId))
  })
}
