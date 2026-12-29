/** Manually refresh the optional quotes bundled for offline use.
 * Usage: node server/market/capture.mjs EU NA [--details-only] [--grades]
 * Never invoked by the application. Does not overwrite good data on error. */
import { writeFile, rename } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { setTimeout as delay } from 'node:timers/promises'
import { fetchArsha, readSnapshot } from './service.mjs'
import {
  REGIONS,
  marketGrades,
  normalizeCatalog,
  normalizeVariants,
  normalizeHistory,
  normalizeOrders,
  normalizeHot,
} from './schema.mjs'

const accessories = [
  12237, 12230, 11607, 12042, 12031, 12032, 12060, 12061, 12068, 11625, 11628, 11629, 11630, 11662, 11663, 11828, 11834,
  11853, 11855, 11856, 11875, 12229, 12236, 12251, 12257, 12282,
]
const common = [
  16001, 16002, 44195, 721003, 9065, 9202, 9601, 9609, 4001, 4003, 4605, 44362, 45332, 10010, 715001, 731101, 11014,
  719898, 719902, 719899, 11103, 12094, 11653, 11882, 12276,
]
const charts = [
  16001, 44195, 721003, 9065, 9202, 9601, 9609, 4001, 4003, 4605, 44362, 45332, 10010, 715001, 11653, 11853, 12237,
]
async function save(name, value) {
  const temp = new URL('./snapshots/' + name + '.tmp', import.meta.url)
  await writeFile(temp, gzipSync(JSON.stringify(value), { level: 9 }))
  await rename(temp, new URL('./snapshots/' + name + '.json.gz', import.meta.url))
}
const args = process.argv.slice(2)
for (const region of args.filter((v) => REGIONS.includes(v))) {
  async function get(path) {
    await delay(800)
    return fetchArsha(region, path, 15000)
  }
  try {
    if (!args.includes('--details-only')) {
      const items = normalizeCatalog(await get('market'))
      await save(region, { region, asOf: Date.now(), items })
      console.log(region, items.length, 'listings')
    }
    const detail = { region, asOf: Date.now(), variants: [], history: {}, orders: {} }
    for (const ids of [accessories, common]) {
      const raw = await get('GetWorldMarketSubList?id=' + ids.join(','))
      detail.variants.push(...normalizeVariants(raw, ids))
    }
    const params = '?id=' + charts.join(',') + '&sid=' + charts.map(() => 0).join(',')
    for (const [field, path, normalize] of [
      ['history', 'GetMarketPriceInfo', normalizeHistory],
      ['orders', 'GetBiddingInfoList', normalizeOrders],
    ]) {
      const raw = await get(path + params)
      for (const row of raw.flat(1))
        if (charts.includes(row.id) && row.sid === 0) detail[field][row.id + ':0'] = normalize(row, row.id, row.sid)
    }
    detail.hot = normalizeHot(await get('GetWorldMarketHotList'))
    await save(region + '-detail', detail)
    console.log(region, detail.variants.length, 'variants,', Object.keys(detail.history).length, 'charts')
  } catch (error) {
    console.warn(region, error.message)
    process.exitCode = 1
  }
}
if (args.includes('--grades')) {
  const ids = new Set()
  for (const region of REGIONS) {
    const saved = await readSnapshot(region)
    for (const row of saved?.data ?? []) ids.add(row.id)
  }
  const response = await fetch('https://api.arsha.io/util/db?lang=en', {
    signal: AbortSignal.timeout(90000),
    headers: { Accept: 'application/json' },
    redirect: 'error',
  })
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json'))
    throw new Error('Arsha item database unavailable')
  const grades = marketGrades(await response.json(), ids)
  await save('grades', { asOf: Date.now(), grades })
  console.log(ids.size, 'item grades')
}
