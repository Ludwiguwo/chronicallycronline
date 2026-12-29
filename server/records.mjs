import { transaction } from './transaction.mjs'
import { json } from 'express'

// A single user action can move data between several private records, e.g.
// the shared timer, current draft, unfinished list and journal. Check every
// version and the final storage size before changing any of them.
const maxRecords = 1200
const maxAccount = 12 * 1024 * 1024
const validKey = (key) => typeof key === 'string' && key && key.length <= 150 && !/[\x00-\x1f]/.test(key)

function prepare(entries) {
  if (!Array.isArray(entries) || !entries.length || entries.length > maxRecords) return
  const keys = new Set()
  const rows = []
  for (const entry of entries) {
    const { key, version, value } = entry ?? {}
    if (!validKey(key) || keys.has(key) || !Number.isSafeInteger(version) || version < 0 || value === undefined) return
    const text = JSON.stringify(value)
    if (Buffer.byteLength(text) > 450 * 1024) return
    keys.add(key)
    rows.push({ key, version, text })
  }
  return rows
}

export function attachRecords(router, db, signedIn, onRecordSaved) {
  const read = db.prepare('SELECT version,value FROM records WHERE user=? AND key=?')
  const totals = db.prepare(
    'SELECT COALESCE(SUM(length(CAST(value AS BLOB))),0) AS bytes, COUNT(*) AS count FROM records WHERE user=?',
  )
  const write = db.prepare(
    'INSERT INTO records VALUES (?,?,?,?,?) ON CONFLICT(user,key) DO UPDATE SET value=excluded.value,version=excluded.version,updated=excluded.updated',
  )
  function commit(userId, entries, batch) {
    const changes = []
    const versions = []
    const size = totals.get(userId)
    let conflict = false
    for (const { key, version, text } of entries) {
      const current = read.get(userId, key)
      const currentVersion = current?.version ?? 0
      if (version !== currentVersion) {
        // A retried batch may already have reached the server. Matching values
        // are acknowledged without rewriting a newer version.
        if (!batch || version > currentVersion || text !== current?.value) conflict = true
        versions.push({ key, version: currentVersion })
        continue
      }
      if (!current) size.count++
      size.bytes += Buffer.byteLength(text) - Buffer.byteLength(current?.value ?? '')
      changes.push({ key, text, version: version + 1 })
      versions.push({ key, version: version + 1 })
    }
    if (conflict) {
      const server = entries.map(({ key }) => {
        const current = read.get(userId, key)
        return current ? { key, version: current.version, value: JSON.parse(current.value) } : { key, version: 0 }
      })
      return {
        status: 409,
        body: {
          message: 'This entry was edited elsewhere.',
          server: batch ? server : server[0].version ? server[0] : null,
        },
      }
    }
    if (size.count > maxRecords || size.bytes > maxAccount)
      return { status: 413, body: { message: 'Account storage is full. Export older entries from Settings.' } }
    const now = Date.now()
    for (const { key, text, version } of changes) {
      write.run(userId, key, text, version, now)
      onRecordSaved?.(userId, key)
    }
    return { status: 200, body: batch ? { versions } : { version: versions[0].version } }
  }
  const save = (batch) => (req, res) => {
    const { userId, records } = req.body ?? {}
    if (userId !== req.account.id)
      return res.status(401).json({ message: 'Your session changed. Refresh to continue.' })
    const entries = prepare(batch ? records : [req.body])
    if (!entries) return res.status(400).json({ message: 'Invalid record, duplicate key or entry over 450 KiB.' })
    const result = transaction(db, () => commit(userId, entries, batch))
    res.status(result.status).json(result.body)
  }
  router.put('/records', signedIn, save(false))
  // Auth runs before this larger body is parsed. The usual API allowance is
  // sufficient for one record only. Reserve room for keys and version metadata.
  router.put('/records/batch', signedIn, json({ limit: '13mb' }), save(true))
}
