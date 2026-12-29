// A separate index keeps family tools, horse tack and ship fittings out of
// the class weapon browser. Input is the regional market snapshot only.
import { readFileSync, writeFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { fileURLToPath } from 'node:url'

const clothes = {
  Gatherer: 'Gathering',
  Fisher: 'Fishing',
  Hunter: 'Hunting',
  Cook: 'Cooking',
  Alchemist: 'Alchemy',
  Craftsman: 'Processing',
  Trainer: 'Training',
  Trader: 'Barter',
  Farmer: 'Farming',
  Sailor: 'Sailing',
}
const tools = {
  'Riding Crop': 'Training',
  Chair: 'Fishing',
  'Hunting Bag': 'Hunting',
  Ladle: 'Cooking',
  Flask: 'Alchemy',
  'Sailing Log': 'Sailing',
  'Processing Stone': 'Processing',
}
const hulls = ['Advance', 'Balance', 'Volante', 'Valor', 'Sailboat', 'Frigate']
function slot({ mainCategory: main, subCategory: sub, name }) {
  if (main === 65 && sub >= 3 && sub <= 7 && !name.startsWith('[Donkey]'))
    return ['champron', 'barding', 'saddle', 'stirrups', 'horseshoe'][sub - 3]
  if (main === 70 && sub >= 6 && sub <= 9) {
    const hull = hulls.find(
      (h) => name.startsWith('Epheria Carrack: ' + h + ' (') || name.startsWith('Epheria ' + h + ':'),
    )
    return hull ? hull + '.' + ['figurehead', 'plating', 'cannon', 'sail'][sub - 6] : undefined
  }
  if (main === 15 && sub === 5) {
    const skill = Object.entries(clothes).find(([key]) => name.includes(key + "'s Clothes"))?.[1]
    if (skill) return skill + '.clothes'
  }
  if (main === 40 && sub >= 1 && sub <= 6) return 'Gathering.tool'
  if (main === 40 && sub === 7) return name.endsWith('Float') ? 'Fishing.float' : 'Fishing.rod'
  if (main === 40 && sub === 10) {
    const skill = Object.entries(tools).find(([key]) => name.endsWith(key))?.[1]
    if (skill) return skill + '.tool'
  }
}
export function utilityIndex(items) {
  const groups = {}
  for (const item of items) {
    const key = slot(item)
    if (key) (groups[key] ??= []).push([item.id, item.name])
  }
  return groups
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const location = new URL('../../../server/market/snapshots/EU.json.gz', import.meta.url)
  const { items, asOf } = JSON.parse(gunzipSync(readFileSync(location)))
  const catalog = utilityIndex(items)
  const lines = [
    '// PC EU market snapshot ' + new Date(asOf).toISOString(),
    '// Regenerate with node src/features/gear/buildUtilityListings.mjs',
    '// prettier-ignore',
    'export const utilityListings:Record<string,[number,string][]> = {',
    ...Object.entries(catalog).map(([key, data]) => '  ' + JSON.stringify(key) + ': ' + JSON.stringify(data) + ','),
    '}',
    '',
  ]
  writeFileSync(new URL('./utilityListings.ts', import.meta.url), lines.join('\n'))
}
