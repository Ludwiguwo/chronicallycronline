import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const pngHeader = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const webp = Buffer.from('WEBP')
const mime = (buffer) =>
  buffer?.subarray(0, 8).equals(pngHeader) ? 'image/png' : buffer?.subarray(8, 12).equals(webp) ? 'image/webp' : null
export function iconRouter(directory, request = fetch, store) {
  const router = Router()
  const folder = directory && join(directory, 'pearl-icons')
  const pending = new Map(),
    unavailable = new Map()
  const capacity = 8
  let active = 0
  const queue = []
  async function fetchIcon(id, path) {
    if (active >= capacity) await new Promise((resolve) => queue.push(resolve))
    active++
    try {
      const response = await request('https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/' + id + '.png', {
        redirect: 'error',
        signal: AbortSignal.timeout(5200),
      })
      if (!response.ok || Number(response.headers.get('content-length')) > 150000) throw new Error('Unavailable')
      const buffer = Buffer.from(await response.arrayBuffer())
      if (!mime(buffer) || buffer.length > 150000) throw new Error('Invalid image')
      if (folder)
        await mkdir(folder, { recursive: true })
          .then(() => writeFile(path, buffer))
          .catch(() => {})
      return buffer
    } catch {
      unavailable.set(id, Date.now() + 15 * 60 * 1000)
      return null
    } finally {
      active--
      queue.shift()?.()
      pending.delete(id)
    }
  }
  const limit = rateLimit({ store, windowMs: 60000, limit: 800, standardHeaders: 'draft-8', legacyHeaders: false })
  router.get('/:id', limit, async (req, res) => {
    const id = req.params.id
    if (!/^[1-9]\d{0,7}$/.test(id)) return res.sendStatus(400)
    const path = folder && join(folder, id + '.image')
    let buffer = path ? await readFile(path).catch(() => null) : null
    if (!mime(buffer) && !(unavailable.get(id) > Date.now())) {
      if (!pending.has(id)) {
        if (queue.length > 150) return res.sendStatus(503)
        pending.set(id, fetchIcon(id, path))
      }
      buffer = await pending.get(id)
    }
    if (!mime(buffer)) return res.set('Cache-Control', 'public, max-age=120').sendStatus(404)
    res.type(mime(buffer)).set('Cache-Control', 'public, max-age=604800, stale-while-revalidate=86400').send(buffer)
  })
  return router
}
