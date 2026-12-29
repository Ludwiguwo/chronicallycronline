// Manual refresh of translated market labels, separate from dated price data.
// node server/market/capture-labels.mjs [de fr es ru pt jp kr th cn tw tr]
import { writeFile, rename } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { setTimeout as delay } from 'node:timers/promises'
import { fetchArsha } from './service.mjs'
import { labelIndex, labelLanguages } from './labels.mjs'

const args = process.argv.slice(2)
for (const lang of labelLanguages.filter((key) => !args.length || args.includes(key))) {
  try {
    const body = await fetchArsha('EU', 'market?lang=' + lang, 20000)
    const result = labelIndex(body, lang, Date.now())
    const path = new URL('./snapshots/labels-' + lang + '.json.gz', import.meta.url)
    const tmp = new URL(path + '.tmp')
    const encoded = gzipSync(JSON.stringify(result), { level: 9 })
    await writeFile(tmp, encoded)
    await rename(tmp, path)
    console.log(lang, Object.keys(result.names).length, encoded.length, 'bytes ·', result.names[16001])
  } catch (error) {
    console.warn(lang, error.message)
    process.exitCode = 1
  }
  await delay(1100)
}
