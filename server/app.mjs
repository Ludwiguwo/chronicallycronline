import express from 'express'
import helmet from 'helmet'
import compression from 'compression'
import cookieParser from 'cookie-parser'
import { join } from 'node:path'
import { accountRouter, openDatabase } from './accounts.mjs'
import { createFeedRouter } from './feed.mjs'
import { iconRouter } from './icons.mjs'
import { createMarketRouter } from './market.mjs'
import { createMarketService } from './market/service.mjs'
import { createMarketDelivery } from './market/delivery.mjs'
import { broadcastRouter } from './broadcast.mjs'
import { ocrAssets } from './ocr.mjs'
export function createApp({
  root = process.cwd(),
  db,
  dev = false,
  worker = false,
  limits,
  request = fetch,
  market,
  deliveryOptions,
  dataDir = process.env.DATA_DIR || join(root, '.data'),
} = {}) {
  const app = express()
  const database = db ?? openDatabase(dataDir)
  app.locals.db = database
  app.disable('x-powered-by')
  if (worker || process.env.TRUST_PROXY === '1') app.set('trust proxy', 1)
  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      strictTransportSecurity: process.env.PUBLIC_ORIGIN?.startsWith('https://') ? undefined : false,
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'", ...(dev ? ["'unsafe-inline'"] : [])],
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          connectSrc: ["'self'", ...(dev ? ['ws:', 'wss:'] : [])],
          fontSrc: ["'self'", 'data:'],
          workerSrc: ["'self'", 'blob:'],
          frameSrc: ['https://www.youtube-nocookie.com'],
          frameAncestors: ["'self'"],
          formAction: ["'self'"],
          upgradeInsecureRequests: null,
        },
      },
    }),
  )
  if (!worker) {
    app.use(compression())
    app.use('/ocr/v7', ocrAssets())
  }
  app.use('/api', (req, res, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      let crossSite = req.get('sec-fetch-site') === 'cross-site'
      if (req.get('origin')) {
        try {
          const source = new URL(req.get('origin'))
          if (source.host !== req.get('host') && source.origin !== process.env.PUBLIC_ORIGIN) crossSite = true
        } catch {
          crossSite = true
        }
      }
      if (crossSite) return res.status(403).json({ message: 'Open this site directly to make changes.' })
      if (req.headers['content-length'] > 0 && !req.is('application/json'))
        return res.status(415).json({ message: 'Use JSON for this request.' })
    }
    next()
  })
  const normalBody = express.json({ limit: '490kb' })
  app.use('/api', cookieParser(), (req, res, next) => {
    if (req.method === 'PUT' && req.path === '/records/batch') return next()
    normalBody(req, res, next)
  })
  app.get('/api/time', (_req, res) => res.set('Cache-Control', 'no-store').json({ now: Date.now() }))
  app.get('/api/health', (_req, res) => res.json({ ok: true }))
  app.use('/api/broadcast', broadcastRouter(Date.now, limits?.broadcast))
  app.use('/api/feed', createFeedRouter(request))
  app.use('/api/icon', iconRouter(worker ? null : dataDir, request, limits?.icons))
  const marketService = market ?? createMarketService({ db: database })
  const delivery = createMarketDelivery({ ...deliveryOptions, db: database, market: marketService })
  app.locals.marketDelivery = delivery
  app.use('/api/market', createMarketRouter(marketService))
  app.use('/api', accountRouter(database, delivery, limits))
  app.use('/api', (_req, res) => res.status(404).json({ message: 'No such endpoint.' }))
  app.use('/api', (err, req, res, next) => {
    if (res.headersSent) return next(err)
    const status = Number(err?.status) || 500
    if (status >= 500) console.error('API error:', err?.message)
    res.status(status).json({
      message:
        status === 413
          ? 'This entry is too large to save.'
          : status === 400
            ? 'Invalid request data.'
            : 'The request failed. Please try again.',
    })
  })
  return app
}
