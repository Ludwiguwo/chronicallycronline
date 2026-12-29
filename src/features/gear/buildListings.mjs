// Rebuild the gear planner's offline name/ID index from the shared Arsha
// snapshot. Do not copy regional prices or availability into the client.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

export function indexListings(items) {
  const groups = {}
  const armor = ['', 'helmet', 'chest', 'gloves', 'shoes', 'chest']
  const accessories = ['', 'ring', 'necklace', 'ear', 'belt']
  const weapons = new Map()
  const key = (item) => item.mainCategory + ':' + item.subCategory
  for (const item of items) {
    if ([1, 5, 10].includes(item.mainCategory) && item.name.startsWith('Blackstar ')) weapons.set(key(item), item.id)
  }
  for (const item of items) {
    const { mainCategory: main, subCategory: sub, id, name } = item
    const group =
      main === 15
        ? armor[sub]
        : main === 20
          ? accessories[sub]
          : main === 45
            ? 'alchemy'
            : main === 40 && sub === 8
              ? 'hunting'
              : weapons.get(key(item))
    if (group) (groups[group] ??= []).push([id, name])
  }
  return groups
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const location = new URL('../../../server/market/snapshots/EU.json.gz', import.meta.url)
  const { items, asOf } = JSON.parse(gunzipSync(readFileSync(location)))
  const catalog = indexListings(items)
  const rows = Object.entries(catalog).map(
    ([key, data]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(data) + ',',
  )
  const preamble = [
    '// Arsha PC EU market as of ' + new Date(asOf).toISOString(),
    '// Regenerate with node src/features/gear/buildListings.mjs',
    '// Weapon groups use the Blackstar item ID for that weapon model.',
    '// prettier-ignore',
    'export const listingGroups: Record<string, [number, string][]> = {',
  ]
  writeFileSync(new URL('./listingGroups.ts', import.meta.url), [...preamble, ...rows, '}', ''].join('\n'))
}
