import { MemoryStore } from 'express-rate-limit'
import { createHmac, randomBytes } from 'node:crypto'

// The default MemoryStore starts a permanent timer. Sweep during requests
// instead, so an idle public catalog or icon handler can be evicted.
class OnDemandStore extends MemoryStore {
  init({ windowMs }) {
    this.windowMs = windowMs
    this.nextSweep = Date.now() + windowMs
  }
  increment(key) {
    const now = Date.now()
    if (now >= this.nextSweep) {
      this.clearExpired()
      this.nextSweep = now + this.windowMs
    }
    return super.increment(key)
  }
}

// Keep sign-in and publication limits across restarts without writing a
// visitor address or account ID to the database.
export function limits(storage) {
  const { sql, kv } = storage
  let salt = kv.get('request-salt')
  if (!salt) {
    salt = randomBytes(32).toString('hex')
    kv.put('request-salt', salt)
  }
  sql.exec(`
    CREATE TABLE IF NOT EXISTS request_limits (
      bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL, hits INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS request_expiry ON request_limits(expires)
  `)
  let sweep = 0
  function durable(prefix) {
    const bucket = (key) =>
      createHmac('sha256', salt)
        .update(prefix + ':' + key)
        .digest('hex')
    return {
      prefix,
      init(options) {
        this.window = options.windowMs
      },
      increment(key) {
        const now = Date.now()
        if (now >= sweep) {
          sql.exec('DELETE FROM request_limits WHERE expires <= ?', now)
          sweep = now + 60_000
        }
        const { hits, expires } = sql
          .exec(
            `
          INSERT INTO request_limits VALUES (?,?,1)
          ON CONFLICT(bucket) DO UPDATE SET
            hits=CASE WHEN expires<=? THEN 1 ELSE hits+1 END,
            expires=CASE WHEN expires<=? THEN excluded.expires ELSE expires END
          RETURNING hits, expires`,
            bucket(key),
            now + this.window,
            now,
            now,
          )
          .one()
        return { totalHits: hits, resetTime: new Date(expires) }
      },
      resetKey(key) {
        sql.exec('DELETE FROM request_limits WHERE bucket=?', bucket(key))
      },
      decrement(key) {
        sql.exec('UPDATE request_limits SET hits=max(hits-1,0) WHERE bucket=?', bucket(key))
      },
    }
  }
  return {
    auth: durable('auth'),
    posts: durable('posts'),
    views: new OnDemandStore(),
    icons: new OnDemandStore(),
    broadcast: new OnDemandStore(),
    workshop: new OnDemandStore(),
  }
}
