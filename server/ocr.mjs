import { Router } from 'express'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'

export function ocrResources() {
  const require = createRequire(import.meta.url)
  const tesseract = dirname(require.resolve('tesseract.js/package.json'))
  const core = dirname(require.resolve('tesseract.js-core/package.json'))
  const language = dirname(require.resolve('@tesseract.js-data/eng/package.json'))

  // Serve only the engine files used by the local OCR worker. Screenshots stay in the browser.
  return new Map([
    ['worker.min.js', join(tesseract, 'dist/worker.min.js')],
    ['eng.traineddata.gz', join(language, '4.0.0_best_int/eng.traineddata.gz')],
    ...['', '-simd', '-relaxedsimd'].map((feature) => {
      const name = 'tesseract-core' + feature + '-lstm.wasm.js'
      return [name, join(core, name)]
    }),
  ])
}
export function ocrAssets() {
  const resources = ocrResources()
  const router = Router()
  router.get('/:file', (req, res) => {
    const path = resources.get(req.params.file)
    if (!path) return res.sendStatus(404)
    // Keep WebAssembly compilation confined to the OCR worker's context.
    res.set(
      'Content-Security-Policy',
      "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'",
    )
    if (req.params.file.endsWith('.gz')) res.type('application/octet-stream')
    return res.sendFile(basename(path), { root: dirname(path), maxAge: '14d' })
  })
  return router
}
