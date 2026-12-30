import type { Build } from './build'
import { pieceByKey, type Slot } from './equipment'
import { changeValue, type compareCosts, type CostRow, type PriceGroup } from './comparisonRows'
import { valueSubtotal } from './valuation'

type Comparison = ReturnType<typeof compareCosts>
export type SilverRow = CostRow & { parts?: CostRow[] }
const position = [
  'main',
  'sub',
  'awake',
  'helmet',
  'chest',
  'ring1',
  'ring2',
  'gloves',
  'necklace',
  'belt',
  'shoes',
  'ear1',
  'ear2',
  'alchemy',
  'book',
  'back',
  'artifact0',
  'artifact1',
]
const order = (key: string) => {
  const index = position.indexOf(key)
  return index === -1 ? position.length : index
}

// Silver uses the market-style +N overlay on these items, while the
// equipment wheel and upgrade calculations continue to use roman grades.
export function priceMark(build: Build, key: string, fallback?: string) {
  const piece = build.gear[key as Slot]
  if (!piece || piece.level <= 0) return fallback
  const family = pieceByKey.get(piece.key)?.family
  return family === 'Sovereign' || family === 'Edana' || family === 'Slumbering Origin' ? '+' + piece.level : fallback
}

function priceSlot(row: CostRow) {
  if (row.part === 'Reforms') return row.key.replace(/-(caphras|cup|r[0-4])$/, '')
  if (row.group === 'Lightstones') {
    // Combat numbers sockets and artifacts from zero. The Lifeskill
    // catalog starts at one, with a different pair for each skill.
    return row.key
      .replace(/^stone([0-3])$/, (_, n) => 'artifact' + Math.floor(Number(n) / 2))
      .replace(/-lightstone([1-4])$/, (_, n) => '-artifact' + Math.ceil(Number(n) / 2))
  }
  return row.key
}

// Show what is invested in the equipped slot, including any attached
// materials. The category totals below are computed from the original bill,
// never from these rollups, so no investment can be counted twice.
function bySlot(rows: CostRow[]) {
  const slots = new Map<string, CostRow[]>()
  const equipped = new Set(rows.filter((row) => row.group === 'Artifacts').map((row) => row.key))
  for (const row of rows) {
    if (row.group === 'Crystals') continue
    const slot = priceSlot(row)
    // Unmounted lightstones belong only to the Lightstones and Total Cost rows.
    if (row.group === 'Lightstones' && !equipped.has(slot)) continue
    const parts = slots.get(slot) ?? []
    parts.push(row)
    slots.set(slot, parts)
  }
  return slots
}
function groupedQuote(key: string, parts?: CostRow[]): SilverRow | undefined {
  if (!parts?.length) return
  const item = parts.find((row) => row.key === key) ?? parts[0]
  if (parts.length === 1) return item
  const { value, missing } = valueSubtotal(parts)
  const known = parts.some((part) => part.price !== undefined || part.partial !== undefined)
  return { ...item, key, parts, price: missing ? undefined : value, partial: missing && known ? value : undefined }
}
const categories: PriceGroup[] = ['Gear', 'Caphras', 'Crystals', 'Reforge stones', 'Lightstones']
function categoryTotals(rows: CostRow[]) {
  return categories.map((group) => ({
    group,
    ...valueSubtotal(
      rows.filter(
        (row) => row.group === group || (group === 'Gear' && (row.group === 'Artifacts' || row.group === 'Cups')),
      ),
    ),
  }))
}

export function silverOverview(comparison: Comparison) {
  const left = bySlot(comparison.left.rows),
    right = bySlot(comparison.right.rows)
  const changes = new Set(comparison.rows.filter((r) => r.changed).map((r) => priceSlot((r.left ?? r.right)!)))
  const keys = [...new Set([...left.keys(), ...right.keys()])].sort((a, b) => order(a) - order(b))
  return {
    left: categoryTotals(comparison.left.rows),
    right: categoryTotals(comparison.right.rows),
    rows: keys.map((key) => {
      const a = left.get(key),
        b = right.get(key)
      const l = groupedQuote(key, a),
        r = groupedQuote(key, b)
      return {
        key,
        label: (l ?? r)!.label,
        left: l,
        right: r,
        changed: changes.has(key),
        delta: changeValue(valueSubtotal(a ?? []), valueSubtotal(b ?? [])),
      }
    }),
  }
}
