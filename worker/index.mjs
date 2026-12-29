import { DurableObject } from 'cloudflare:workers'
import { handleAsNodeRequest } from 'cloudflare:node'
import { createServer } from 'node:http'
import { initializeDatabase } from '../server/accounts.mjs'
import { createApp } from '../server/app.mjs'
import { REGIONS } from '../server/market/schema.mjs'
import { database } from './storage.mjs'
import { limits } from './limits.mjs'
import { withdraw } from './legacy.mjs'

const accountService = 'community-v1'

export class CronlineService extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env)
    const db = initializeDatabase(database(ctx.storage))
    const app = createApp({ worker: true, db, limits: limits(ctx.storage) })
    this.delivery = app.locals.marketDelivery
    this.server = createServer(app)
    this.server.listen(0)
  }

  fetch(request) {
    return handleAsNodeRequest(this.server.address().port, request)
  }

  async deliver() {
    if (this.delivery.available) await this.delivery.tick()
    else this.delivery.store.prune()
  }
}

function target(url) {
  // Keep the market archives and in-memory catalog for each PC region
  // separate. Private records, sharing and live overlays have one writer.
  if (url.pathname.startsWith('/api/market/')) {
    const region = (url.searchParams.get('region') ?? 'EU').toUpperCase()
    return 'market-v1-' + (REGIONS.includes(region) ? region : 'EU')
  }
  return accountService
}

async function api(request, env, url) {
  const headers = new Headers(request.headers)
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = headers.get('Origin')
    if ((origin && origin !== url.origin) || headers.get('Sec-Fetch-Site') === 'cross-site')
      return Response.json({ message: 'Open this site directly to make changes.' }, { status: 403 })
    if (request.body && !/^application\/json(?:\s*;|$)/i.test(headers.get('content-type') ?? '')) {
      // A bodyless DELETE can arrive as an empty stream. Reject the first
      // nonempty chunk of any untyped payload without buffering it.
      for await (const chunk of request.body) {
        if (chunk.byteLength) return Response.json({ message: 'Use JSON for this request.' }, { status: 415 })
      }
      headers.delete('transfer-encoding')
      headers.delete('content-length')
      request = new Request(url, { method: request.method, headers })
    }
  }
  if (url.pathname === '/api/grind-pool') return withdraw(request, env.DB)
  headers.delete('forwarded')
  headers.delete('x-forwarded-host')
  headers.set('x-forwarded-for', headers.get('cf-connecting-ip') || '127.0.0.1')
  headers.set('x-forwarded-proto', url.protocol.slice(0, -1))
  headers.set('accept-encoding', 'identity')
  const name = target(url)
  if (name !== accountService) headers.delete('cookie')
  return env.API.getByName(name).fetch(new Request(request, { headers }))
}

const shellPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'self'",
  "form-action 'self'",
  "object-src 'none'",
  "style-src 'self' 'unsafe-inline'",
  "script-src 'self'",
  "img-src 'self' data: blob: https:",
  "connect-src 'self'",
  "font-src 'self' data:",
  "worker-src 'self' blob:",
  'frame-src https://www.youtube-nocookie.com',
].join('; ')

async function shell(request, env, url) {
  if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 })
  const path = url.pathname
  if (
    path !== '/index.html' &&
    (/^\/(?:docs|server|market-data|assets|ocr|src|gear)(?:\/|$)/i.test(path) ||
      /(?:^|\/)\.|\.(?:js|jsx|mjs|css|tsx?|html|jsonc?|map|sql|sqlite|gz|bin|svg|webp|jpg|png|woff2?)$/i.test(path))
  ) {
    return new Response('Not found', { status: 404 })
  }
  const html = await env.ASSETS.fetch(new URL('/index.html', url), { method: request.method })
  const response = new Response(html.body, html)
  response.headers.set('Cache-Control', 'no-cache')
  response.headers.set('Content-Security-Policy', shellPolicy)
  response.headers.set('Referrer-Policy', 'no-referrer')
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'SAMEORIGIN')
  response.headers.set('Cross-Origin-Opener-Policy', 'same-origin')
  return response
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) return api(request, env, url)
    return shell(request, env, url)
  },

  async scheduled(_event, env) {
    if (env.DISCORD_MARKET_BOT_TOKEN && env.DISCORD_CLIENT_ID && env.DISCORD_CLIENT_SECRET)
      await env.API.getByName(accountService).deliver()
  },
}
