import { transaction } from './transaction.mjs'
import { randomUUID } from 'node:crypto'
import { featuredBy } from './players.mjs'
import { playerGuide, playerSlug, readingTime } from '../src/data/guide-model.mjs'

const fail = (res, message, status = 400) => res.status(status).json({ message })
export function initGuideTables(db) {
  db.exec(
    'CREATE TABLE IF NOT EXISTS article_lengths(id TEXT PRIMARY KEY REFERENCES entries(id) ON DELETE CASCADE, minutes INTEGER NOT NULL)',
  )
  db.exec('CREATE INDEX IF NOT EXISTS board_recent ON entries(kind,created DESC)')
  db.exec(
    "CREATE TRIGGER IF NOT EXISTS cleanup_article AFTER DELETE ON entries WHEN OLD.kind='guides' BEGIN " +
      'DELETE FROM favorites WHERE subject=OLD.id; DELETE FROM reads WHERE subject=OLD.id; ' +
      "DELETE FROM entries WHERE kind='guide-'||OLD.id; END;",
  )
}
export function attachGuides(router, db, { signedIn, postLimit, regions }) {
  const rowFor = db.prepare(
    `SELECT e.id,e.region,e.user AS userId,e.created AS createdAt,u.name AS author,${featuredBy},e.data FROM entries e JOIN users u ON e.user=u.id WHERE e.kind='guides' AND e.id=?`,
  )
  const existing = db.prepare("SELECT 1 FROM entries WHERE kind='guides' AND id=?")
  const metadata = db.prepare(
    "SELECT e.id AS slug,e.region,e.created AS updated,u.name AS author,json_extract(e.data,'$.title') AS title, " +
      "json_extract(e.data,'$.summary') AS summary,json_extract(e.data,'$.topic') AS topic,json_extract(e.data,'$.art') AS art,l.minutes " +
      "FROM entries e JOIN users u ON u.id=e.user JOIN article_lengths l ON e.id=l.id WHERE e.kind='guides' ORDER BY e.created DESC,e.id",
  )
  router.get('/guides', (_req, res) => res.json({ items: metadata.all() }))
  router.get('/board/guides/:id', (req, res) => {
    const row = rowFor.get(req.params.id)
    if (!row) return fail(res, 'This guide is no longer available.', 404)
    res.json({
      ...row,
      playerHandle: row.playerHandle ?? undefined,
      mine: req.account?.id === row.userId,
      data: JSON.parse(row.data),
    })
  })
  function save(req, res) {
    const { region, data, base } = req.body ?? {}
    const parsed = playerGuide.safeParse(data)
    if (!regions.includes(region) || !parsed.success)
      return fail(res, 'Check the topic, cover, references and text before publishing.')
    const id = req.params.id || 'player-' + randomUUID()
    const article = JSON.stringify(parsed.data)
    const author = req.account.id
    const current = req.params.id ? rowFor.get(id) : undefined
    if (req.params.id && current?.userId !== author) return fail(res, 'Guide not found for this account.', 404)
    if (current && base !== current.createdAt)
      return fail(res, 'This guide changed since you started editing. Reload and compare with your draft.', 409)
    const updated = Math.max(Date.now(), (current?.createdAt ?? 0) + 1)
    const saved = transaction(db, () => {
      if (current) {
        const changes = db
          .prepare("UPDATE entries SET data=?,created=?,region=? WHERE kind='guides' AND id=? AND user=? AND created=?")
          .run(article, updated, region, id, author, base).changes
        if (!changes) return false
      } else {
        db.prepare("INSERT INTO entries VALUES (?,?,'guides',?,?,?)").run(id, author, region, article, updated)
      }
      db.prepare('INSERT OR REPLACE INTO article_lengths(id,minutes) VALUES (?,?)').run(
        id,
        readingTime(parsed.data.sections),
      )
      return true
    })
    if (!saved) return fail(res, 'The guide was edited elsewhere. Reload to review your draft.', 409)
    res.status(current ? 200 : 201).json({ id, updated })
  }
  router.post('/board/guides', signedIn, postLimit, save)
  router.put('/board/guides/:id', signedIn, postLimit, save)
  // Prevent late replies and view counters from recreating deleted articles.
  router.use(['/board/:kind', '/reaction/:kind'], (req, res, next) => {
    const subject = req.params.kind.replace(/^guide-/, '')
    if (subject.startsWith('player-') && (!playerSlug.test(subject) || !existing.get(subject)))
      return fail(res, 'This guide is no longer available.', 404)
    next()
  })
}
