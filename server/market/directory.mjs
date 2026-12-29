// Optional offline item lookup. Never pass through a price, count or
// observation from a regional market into this cross-region reference.
import { writeFile, rename } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { REGIONS } from './schema.mjs'
import { readSnapshot } from './service.mjs'

export function indexCatalogs(snapshots) {
  const items = new Map()
  const dates = []
  for (const saved of snapshots) {
    if (!saved) continue
    dates.push(saved.asOf)
    for (const { id, name, mainCategory, subCategory, grade } of saved.data) {
      if (!items.has(id)) items.set(id, [id, name, mainCategory, subCategory, grade ?? null])
    }
  }
  if (!items.size) throw new Error('No catalog data available')
  return { from: Math.min(...dates), to: Math.max(...dates), rows: [...items.values()].sort((a, b) => a[0] - b[0]) }
}
export async function makeDirectory() {
  return indexCatalogs(await Promise.all(REGIONS.map((region) => readSnapshot(region))))
}
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = await makeDirectory()
  if (result.rows.length < 10000) throw new Error('Incomplete market item directory')
  const target = new URL('../../src/data/market-directory.json', import.meta.url)
  const staging = new URL(target.href + '.tmp')
  await writeFile(staging, JSON.stringify(result) + '\n')
  await rename(staging, target)
  console.log(result.rows.length + ' item references')
}
