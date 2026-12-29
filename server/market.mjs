import { Router } from 'express'
import { promisify } from 'node:util'
import { gzip } from 'node:zlib'
import { parseIds, REGIONS } from './market/schema.mjs'
import { labelLanguages, readLabels } from './market/labels.mjs'
import { createMarketService } from './market/service.mjs'

const zip = promisify(gzip)
export function createMarketRouter(service = createMarketService()) {
  const router = Router()
  const compressed = new WeakMap()
  const invalid = (res, reason) => res.status(400).json({ error: reason })
  router.use((req, res, next) => {
    const region = req.query.region ?? 'EU'
    if (typeof region !== 'string' || !REGIONS.includes(region.toUpperCase()))
      return invalid(res, 'Choose a supported PC region.')
    res.locals.region = region.toUpperCase()
    res.set('Cache-Control', 'private, no-store')
    next()
  })
  router.get('/names/:lang', async (req, res) => {
    const { lang } = req.params
    if (!labelLanguages.includes(lang)) return invalid(res, 'Choose a supported item language.')
    const index = await readLabels(lang)
    if (!index) return res.status(503).json({ error: 'Names are unavailable in this language.' })
    res.set('Cache-Control', 'public, max-age=3600').json(index)
  })
  router.get('/prices', async (req, res) => {
    const ids = parseIds(req.query.ids)
    if (!ids) return invalid(res, 'Use 1–100 comma-separated item IDs.')
    const { data, asOf, source } = await service.prices(res.locals.region, ids)
    res.json({ prices: data, asOf, source })
  })
  router.get('/catalog', async (req, res) => {
    const result = await service.catalog(res.locals.region)
    res.vary('Accept-Encoding')
    if (req.get('Accept-Encoding') && req.acceptsEncodings('gzip', 'identity') === 'gzip') {
      if (!compressed.has(result)) compressed.set(result, zip(JSON.stringify(result)))
      res
        .type('application/json')
        .set('Content-Encoding', 'gzip')
        .send(await compressed.get(result))
    } else res.json(result)
  })
  router.get('/variants', async (req, res) => {
    const ids = parseIds(req.query.ids, 40)
    if (!ids) return invalid(res, 'Use 1–40 comma-separated item IDs.')
    res.json(await service.variants(res.locals.region, ids))
  })
  router.get('/item/:id', async (req, res) => {
    const ids = parseIds(req.params.id, 1)
    const sid = req.query.sid ?? '0'
    if (!ids || typeof sid !== 'string' || !/^\d{1,2}$/.test(sid))
      return invalid(res, 'Check the item and enhancement level.')
    res.json(await service.item(res.locals.region, ids[0], Number(sid)))
  })
  router.get(['/hot', '/queue'], async (req, res) => {
    res.json(await service.feed(res.locals.region, req.path === '/queue' ? 'queue' : 'hot'))
  })
  router.get('/activity', async (req, res) => {
    const hours = req.query.hours ?? '24'
    if (!['3', '12', '24', '72', '168', '336'].includes(hours)) return invalid(res, 'Unsupported activity interval.')
    res.json(await service.activity(res.locals.region, Number(hours)))
  })
  router.use((error, req, res, next) => {
    if (res.headersSent) return next(error)
    res.status(503).json({ error: 'Market data for ' + res.locals.region + ' is unavailable. Try again shortly.' })
  })
  return router
}
export default createMarketRouter()
