/**
 * Refresh exact equipment listings in small batches. Run from the project root
 * with Node and development dependencies installed. No credentials required.
 * node server/market/capture-equipment.mjs EU NA
 */
import { writeFile, rename } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { setTimeout as delay } from 'node:timers/promises'
import 'tsx/esm'
import { readSnapshot, fetchArsha } from './service.mjs'
import { REGIONS, normalizeVariants } from './schema.mjs'
const { equipment, available, marketId } = await import('../../src/features/gear/equipment.ts')
const { classNames } = await import('../../src/lib/classes.ts')
const { equipment: profiles } = await import('../../src/features/enhance/equipment.ts')
const { listingId } = await import('../../src/features/enhance/valuation.ts')
const planned = equipment.flatMap((piece) =>
  classNames.filter((name) => available(piece, name)).map((name) => marketId(piece, name)),
)
const ids = [...new Set([...profiles.map(listingId), ...planned].filter(Boolean))].sort((a, b) => a - b)
const regions = [...new Set(process.argv.slice(2))]
if (!regions.length || regions.some((region) => !REGIONS.includes(region)))
  throw new Error('Provide PC region codes such as EU NA.')
for (const region of regions) {
  try {
    const catalog = await readSnapshot(region)
    if (!catalog) throw new Error('Save a regional catalog first.')
    // The full category list can lag the individual listing service.
    // The planner and simulator include only verified market IDs.
    // Query them directly so a new class does not lose its price ladders.
    const requested = ids
    const variants = []
    const timestamps = {}
    for (let i = 0; i < requested.length; i += 30) {
      const batch = requested.slice(i, i + 30)
      await delay(1100)
      const raw = await fetchArsha(region, 'GetWorldMarketSubList?id=' + batch.join(','), 20000)
      const rows = normalizeVariants(raw, batch)
      const at = Date.now()
      for (const row of rows) timestamps[row.id] = at
      variants.push(...rows)
    }
    const count = Object.keys(timestamps).length
    if (!variants.length || count < requested.length * 0.95)
      throw new Error('Incomplete response. Keeping previous snapshot.')
    const file = new URL('./snapshots/' + region + '-equipment.json.gz', import.meta.url)
    const temp = new URL(file.href + '.tmp')
    await writeFile(temp, gzipSync(JSON.stringify({ region, timestamps, variants }), { level: 9 }))
    await rename(temp, file)
    console.log(region, variants.length, 'stages for', count, 'of', requested.length, 'equipment models')
  } catch (error) {
    process.exitCode = 1
    console.warn(region, error.message)
  }
}
