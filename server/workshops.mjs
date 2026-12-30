import { randomUUID, randomInt } from 'node:crypto'
import { z } from 'zod'
import { transaction } from './transaction.mjs'
import { publicationForm, projectPage } from '../src/features/enhance/lab/publication.ts'

export function initWorkshops(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS workshops (
      user TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL UNIQUE, revision TEXT NOT NULL, ordering INTEGER NOT NULL,
      listed INTEGER NOT NULL, clips INTEGER NOT NULL, selection TEXT NOT NULL,
      summary TEXT NOT NULL, page TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS workshop_listing ON workshops(listed,ordering);
  `)
}
const watched = ['enhance.lab.journal', 'enhance.lab.assumptions', 'enhance.lab.edits', 'enhance.lab.growth']
const reject = (res, status, message) => res.status(status).json({ message })
const conflict = 'Your Workshop changed elsewhere. Reload it to review your selection.'
const revoke = z.strictObject({ userId: z.string().uuid(), revision: z.string().uuid() })
const directory = z.strictObject({
  offset: z.coerce.number().int().min(0).max(1000000).default(0),
  limit: z.coerce.number().int().min(1).max(20).default(5),
  order: z.enum(['random', 'asc', 'desc']).default('random'),
  seed: z.coerce.number().int().min(1).max(2147483646).default(1),
})
export function attachWorkshops(router, db, { signedIn, postLimit }) {
  const read = db.prepare('SELECT id,revision,listed,clips,selection FROM workshops WHERE user=?')
  const records = db.prepare(`SELECT key,value FROM records WHERE user=? AND key IN (?,?,?,?)`)
  const save = db.prepare(`INSERT INTO workshops(user,id,revision,ordering,listed,clips,selection,summary,page)
    VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(user) DO UPDATE SET id=excluded.id,revision=excluded.revision,
    listed=excluded.listed,clips=excluded.clips,selection=excluded.selection,summary=excluded.summary,page=excluded.page`)
  const contents = ` FROM workshops w JOIN users u ON w.user=u.id LEFT JOIN player_pages p ON w.user=p.user`
  const publicView = db.prepare('SELECT w.id,u.name,p.handle,w.listed,w.page' + contents + ' WHERE w.id=?')
  const remove = db.prepare('DELETE FROM workshops WHERE user=? AND revision=?')
  function own(user) {
    const row = read.get(user)
    return row
      ? { id: row.id, revision: row.revision, listed: !!row.listed, clips: !!row.clips, ids: JSON.parse(row.selection) }
      : null
  }
  function project(user, config) {
    const values = Object.fromEntries(records.all(user, ...watched).map((r) => [r.key, JSON.parse(r.value)]))
    return projectPage(config, values)
  }
  function write(user, id, revision, config, doc) {
    save.run(
      user,
      id,
      revision,
      randomInt(1, 2147483647),
      +config.listed,
      +config.clips,
      JSON.stringify(doc.ids),
      JSON.stringify(doc.summary),
      JSON.stringify(doc.page),
    )
  }
  router.get('/account/workshop', signedIn, (req, res) => res.json({ publication: own(req.account.id) }))
  router.put('/account/workshop', signedIn, postLimit, (req, res) => {
    const checked = publicationForm.safeParse(req.body)
    if (!checked.success) return reject(res, 400, 'Choose a valid set of items to share.')
    const { userId, revision, rotate, ...config } = checked.data
    if (userId !== req.account.id) return reject(res, 401, 'Account changed. Refresh the page.')
    const saved = transaction(db, () => {
      const current = own(userId)
      if ((current?.revision ?? null) !== revision) return false
      const doc = project(userId, config)
      if (!doc || doc.ids.length !== config.ids.length) return false
      write(userId, rotate || !current ? randomUUID() : current.id, randomUUID(), config, doc)
      return true
    })
    if (!saved) return reject(res, 409, conflict)
    res.status(revision ? 200 : 201).json({ publication: own(userId) })
  })
  router.delete('/account/workshop', signedIn, (req, res) => {
    const data = revoke.safeParse(req.body)
    if (!data.success) return reject(res, 400, 'Confirm the page to unpublish.')
    if (req.account.id !== data.data.userId) return reject(res, 401, 'Account changed. Refresh the page.')
    if (!remove.run(req.account.id, data.data.revision).changes) return reject(res, 409, conflict)
    res.json({ publication: null })
  })
  router.get('/workshops', (req, res) => {
    const checked = directory.safeParse(req.query)
    if (!checked.success) return reject(res, 400, 'Invalid page or sorting option.')
    const { limit, offset, order, seed } = checked.data
    const sort =
      order === 'random' ? '(w.ordering * ?) % 2147483647' : order === 'asc' ? 'u.normalized ASC' : 'u.normalized DESC'
    const rows = db
      .prepare(
        'SELECT w.id,u.name,p.handle,w.summary' +
          contents +
          ' WHERE w.listed=1 ORDER BY ' +
          sort +
          ',w.id LIMIT ? OFFSET ?',
      )
      .all(...(order === 'random' ? [seed, limit, offset] : [limit, offset]))
    const count = db.prepare('SELECT COUNT(*) AS n FROM workshops WHERE listed=1').get().n
    res.json({
      count,
      cards: rows.map((r) => ({ id: r.id, name: r.name, handle: r.handle || undefined, ...JSON.parse(r.summary) })),
    })
  })
  router.get('/workshops/:id', (req, res) => {
    const doc = z.string().uuid().safeParse(req.params.id).success && publicView.get(req.params.id)
    if (!doc) return reject(res, 404, 'This Workshop is no longer available.')
    res.json({
      id: doc.id,
      name: doc.name,
      handle: doc.listed && doc.handle ? doc.handle : undefined,
      ...JSON.parse(doc.page),
    })
  })
  // Called in the same transaction as the private edit. Removing a selected
  // item also removes the grant. Restoring a backup cannot republish it.
  return (user, key) => {
    if (!watched.includes(key)) return
    const current = own(user)
    if (!current) return
    const doc = project(user, current)
    if (!doc) {
      remove.run(user, current.revision)
      return
    }
    const revision = doc.ids.length === current.ids.length ? current.revision : randomUUID()
    write(user, current.id, revision, current, doc)
  }
}
