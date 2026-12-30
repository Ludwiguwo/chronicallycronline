import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import { rateLimit } from 'express-rate-limit'
import { frameSchema, maxAge, liveLimit, readId } from '../src/companion/broadcast.mjs'

// Per-process, short-lived, explicitly created browser sources. A read link
// grants no write rights. The write token never appears in a URL or a cookie.
export function broadcastRouter(now = Date.now, store, restricted) {
  const schema = restricted?.schema ?? frameSchema
  const router = Router()
  const live = new Map()
  function remove(id) {
    clearTimeout(live.get(id)?.timer)
    live.delete(id)
  }
  function keep(id, reading) {
    remove(id)
    const delay = Math.max(0, Math.min(maxAge, reading.expires - now()))
    const timer = setTimeout(() => remove(id), delay)
    timer.unref()
    live.set(id, { ...reading, timer })
  }
  const issue = () => randomBytes(24).toString('base64url')
  const active = (session, at) => session && session.at + maxAge > at && session.expires > at
  const limit = rateLimit({
    store,
    windowMs: 60000,
    limit: 12,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Wait a minute before starting another broadcast.' },
  })
  const expired = (res) => res.status(404).json({ message: 'This source is no longer active.' })
  const invalid = (res) => res.status(400).json({ message: 'Check the selected overlay metrics.' })
  router.use((_req, res, next) => {
    res.set('Cache-Control', 'private, no-store')
    const at = now()
    for (const [id, value] of live) if (!active(value, at)) remove(id)
    next()
  })
  router.post('/start', limit, (req, res) => {
    if (restricted && (!req.account || req.body?.userId !== req.account.id))
      return res.status(401).json({ message: 'Sign in again before streaming.' })
    const data = schema.safeParse(req.body?.frame)
    if (!data.success) return invalid(res)
    if (live.size >= 256) return res.status(503).json({ message: 'All stream slots are in use. Try again shortly.' })
    const id = issue(),
      write = issue(),
      at = now(),
      expires = at + liveLimit
    keep(id, { write, at, expires, frame: data.data, sequence: 0, owner: restricted?.session(req) })
    res.status(201).json({ id, write, expires })
  })
  router.get('/', (req, res) => {
    const id = req.get('x-overlay-source')
    const session = live.get(id)
    if (!session) return expired(res)
    if (restricted && !restricted.active(session.owner)) {
      remove(id)
      return expired(res)
    }
    res.json({ frame: session.frame, age: Math.max(0, now() - session.at) })
  })
  router.post(['/update', '/stop'], (req, res) => {
    const { id, write, sequence, frame } = req.body ?? {}
    if (typeof id !== 'string' || !readId.test(id)) return expired(res)
    const session = live.get(id)
    if (
      !session ||
      session.write !== write ||
      (restricted && (!req.account || session.owner !== restricted.session(req)))
    )
      return expired(res)
    if (req.path === '/stop') remove(id)
    else {
      const data = schema.safeParse(frame)
      if (!data.success || !Number.isSafeInteger(sequence) || sequence < 1) return invalid(res)
      if (sequence > session.sequence) keep(id, { ...session, frame: data.data, at: now(), sequence })
    }
    res.sendStatus(204)
  })
  return router
}
