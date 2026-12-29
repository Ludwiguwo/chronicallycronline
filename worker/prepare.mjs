import { copyFile, mkdir, readdir, writeFile } from 'node:fs/promises'
import { ocrResources } from '../server/ocr.mjs'

const root = new URL('../dist/', import.meta.url)
const market = new URL('../server/market/snapshots/', import.meta.url)
await mkdir(new URL('ocr/v7/', root), { recursive: true })
for (const [file, source] of ocrResources()) await copyFile(source, new URL('ocr/v7/' + file, root))

// Only compressed, public market snapshots belong in the static binding.
await mkdir(new URL('market-data/', root), { recursive: true })
for (const file of await readdir(market)) {
  if (!/^(?:[A-Z]{2,4}(?:-equipment|-detail)?|grades|labels-[a-z]{2})\.json\.gz$/.test(file)) continue
  await copyFile(new URL(file, market), new URL('market-data/' + file.replace('.json.gz', '.bin'), root))
}
await writeFile(
  new URL('_headers', root),
  `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
/assets/*
  Cache-Control: public, max-age=31536000, immutable
/ocr/v7/*
  Cache-Control: public, max-age=1209600
  Content-Security-Policy: default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'
/ocr/v7/eng.traineddata.gz
  Content-Type: application/octet-stream
/offline-worker.js
  Cache-Control: no-cache
`,
)
