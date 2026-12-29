import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { join, resolve, relative, isAbsolute } from 'node:path'
import { existsSync, realpathSync, mkdirSync } from 'node:fs'
import express from 'express'
import { createApp } from './app.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))
const dev = process.argv.includes('--dev')
const port = Number(process.env.PORT ?? (dev ? 5173 : 4173))
const host = process.env.HOST ?? '127.0.0.1'
const storage = resolve(process.env.DATA_DIR || join(root, '.data'))
mkdirSync(storage, { recursive: true, mode: 0o700 })
const dataDir = realpathSync(storage)
const inside = (dir, child) => {
  const path = relative(dir, child)
  return path === '' || (!path.startsWith('..') && !isAbsolute(path))
}
for (const name of ['public', 'dist']) {
  const path = join(root, name)
  if (inside(existsSync(path) ? realpathSync(path) : path, dataDir))
    throw new Error('Choose a private DATA_DIR outside public and dist.')
}
const app = createApp({ dev, root, dataDir })
const server = createServer(app)
let vite
if (dev) {
  const { createServer: createVite } = await import('vite')
  const privateFiles = [
    '.env',
    '.env.*',
    '*.{crt,pem}',
    '**/*.sqlite*',
    '**/.git/**',
    '**/.data/**',
    '**/.runtime/**',
    '**/server/**',
    '**/docs/**',
  ]
  if (inside(root, dataDir) && relative(root, dataDir))
    privateFiles.push('**/' + relative(root, dataDir).split('\\').join('/') + '/**')
  vite = await createVite({
    root,
    server: {
      middlewareMode: true,
      hmr: { server },
      watch: { awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 20 } },
      fs: { deny: privateFiles },
    },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  const path = join(root, 'dist')
  if (!existsSync(join(path, 'index.html'))) throw new Error('Run npm run build before starting the production server.')
  app.get('/offline-worker.js', (_req, res) =>
    res.set('Cache-Control', 'no-cache').sendFile('offline-worker.js', { root: path }),
  )
  app.use('/assets', express.static(join(path, 'assets'), { maxAge: '1y', immutable: true }))
  app.use(express.static(path, { maxAge: '1h', index: false }))
  app.get('/{*any}', (req, res) => {
    if (!req.accepts('html') || req.path.match(/\.(css|js|webp|png|jpg|svg|json|woff2)$/i)) return res.sendStatus(404)
    res.set('Cache-Control', 'no-cache').sendFile('index.html', { root: path })
  })
}
server.listen(port, host, () => {
  console.log('ChronicallyCronline listening at http://' + host + ':' + port)
  app.locals.marketDelivery.start()
})
let stopping = false
async function stop() {
  if (stopping) return
  stopping = true
  await app.locals.marketDelivery.stop()
  await vite?.close()
  server.close(() => {
    app.locals.db.close()
  })
  server.closeIdleConnections()
}
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
