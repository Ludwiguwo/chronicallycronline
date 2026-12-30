import type { Build } from './build'
import { crystalIconId } from './crystals'
import { crystalReferenceLabel } from './crystalPrices'
import { stackItems } from '@/features/enhance/stack'
import { enhancementEstimator, enhancementPaths, exchangeIds, type Cost } from './railEnhancement'
import {
  categoryNames,
  gearGrade,
  enhanceMark,
  equipmentFor,
  equipmentName,
  marketId,
  pieceByKey,
  pieceIcon,
  slotType,
  type Piece,
  type Slot,
} from './equipment'
import { artifactByKey, artifactGrade } from './lightstones'
import { plannedLightstones } from './plannedStones'
import { lifeEquipment, type LifeSource } from './lifeGear'
import { marketIds } from './materialCosts'
import { ladderMaterials, lifeLadder, listedEnhancement, listedLadder } from './marketEnhancement'
import { baseQuote, bill, emptyPrices, lookupPiece, priceRequests, type QuoteBook } from './pricing'
import { itemName } from './railSources'

type Badge = 'MKT' | 'ENH' | 'RFM' | 'SET' | 'REF'
export type SilverItem = {
  equipment?: Piece
  life?: { id?: number; name: string; level: number }
  key: string
  name: string
  icon?: number
  image?: string
  mark?: string
  grade?: number
  empty?: boolean
  badge?: Badge
  lines: Cost[]
  // Base item and its inherent reforms, before independent socket/cup rows.
  baseLines?: Cost[]
  total: number
  missing: number
}
export type SilverGroup = { name: string; items: SilverItem[]; total: number; missing: number }
const slots = [
  ['Weapons', ['main', 'awake', 'sub']],
  ['Armors', ['helmet', 'chest', 'gloves', 'shoes']],
  ['Accessories', ['ring1', 'ring2', 'ear1', 'ear2', 'necklace', 'belt']],
] as const
const labels: Partial<Record<Slot, string>> = { main: 'Main Weapon', sub: 'Sub Weapon', alchemy: 'Alchemy Stone' }

export function compactSilver(value: number) {
  if (value >= 1e12) return (value / 1e12).toFixed(2) + ' T'
  if (value >= 1e9) return (value / 1e9).toFixed(2) + ' B'
  if (value >= 1e6) return (value / 1e6).toFixed(1) + ' M'
  if (value >= 1e3) return Math.round(value / 1e3) + ' K'
  return String(Math.round(value))
}

function empty(key: string, name: string): SilverItem {
  return { key, name, empty: true, lines: [], total: 0, missing: 0 }
}
function amount(lines: Cost[]) {
  return {
    total: lines.reduce((sum, line) => sum + (line.value ?? 0), 0),
    missing: lines.filter((line) => line.value === undefined).length,
  }
}
function group(name: string, items: SilverItem[]): SilverGroup {
  return { name, items, ...amount(items.flatMap((item) => item.lines)) }
}

// The equipment picker exposes some reforms as distinct catalog entries,
// while older builds store cups separately. Only expand the former here.
// Ingredient IDs refer to market listings, never to an item's art ID.
const reformMaterials: Record<string, number[]> = {
  'Fiery ': [9771],
  'Storm Devoured ': [9787],
  'Earthshaking ': [9793],
  'Dawnbound ': [820974],
  'Sunstarved ': [820975],
  'Duskborne ': [820976],
  'Moonhushed ': [820977],
  'Moonlit ': [8141],
  'Clouded ': [8148],
  'Starlit ': [8149],
  'Tidal ': [8181],
  'Nightfallen ': [8182],
  'Arboreal ': [8417],
  'Blessed ': [8421],
  'Exalted ': [8421, 8432],
}
const heraldCrystal = 821251
const materialNames: Record<number,string> = {
  9771: "Inverted Heart of Garmoth",
  9787: "Heart of Karanda",
  9793: "Heart of Kutum",
  820974: "Cup of Destined Dawn",
  820975: "Cup of Callous Sun",
  820976: "Cup of Burgeoning Dusk",
  820977: "Cup of Reticent Moonbeams",
  8141: "Cup of Arid Moonlight",
  8148: "Cup of a Lonely Cloud",
  8149: "Cup of Dwindling Starlight",
  8181: "Cup of Lone Tide",
  8182: "Cup of Tragic Nightfall",
  8417: "Cup of Earth's Sorrows",
  8421: "Blessed Soul Fragment",
  8432: "Exalted Soul Fragment",
  821251: "Flawless Herald's Crystal",
  45224: "Resplendent Alchemy Stone of Destruction",
  45228: "Splendid Alchemy Stone of Destruction",
  45232: "Shining Alchemy Stone of Destruction",
  45256: "Resplendent Alchemy Stone of Protection",
  45260: "Splendid Alchemy Stone of Protection",
  45264: "Shining Alchemy Stone of Protection",
}
function reformLine(id:number,book:QuoteBook):Cost{
  return {label:'Reform materials',detail:materialNames[id],icon:id,value:baseQuote(id,book).price}
}
function basePiece(p: Piece, cls: string) {
  const g = pieceByKey.get(p.key)
  if (g && p.price === undefined && !marketId(g, cls)) {
    const name = equipmentName(g, cls)
    if (g.type === 'alchemy') {
      const ranked = name.match(
        /^(?:(Blessed|Exalted) )?(Resplendent|Splendid|Shining) (Vell's Heart|Khan's Heart: (?:Destruction|Protection))$/,
      )
      if (ranked) {
        const [, reform, rank, heart] = ranked
        const stones = equipmentFor('alchemy', cls)
        const base = stones.find((item) => item.name === heart)
        const type = heart.endsWith('Protection') ? 'Protection' : 'Destruction'
        const ingredient = stones.find(
          (item) => item.name === rank + ' Alchemy Stone of ' + type && marketId(item, cls),
        )
        // A Blessed or Exalted heart uses the fragment price in place of
        // the ranked stone price. A standalone reformed stone keeps its rank.
        const ids = reform ? reformMaterials[reform + ' '] : ingredient ? [marketId(ingredient, cls)!] : []
        if (base && ids.length) return { base, ids, piece: { ...p, key: base.key } }
      }
    }
    for (const [prefix, ids] of Object.entries(reformMaterials)) {
      if (!name.startsWith(prefix)) continue
      const base = equipmentFor(g.type, cls).find((item) => equipmentName(item, cls) === name.slice(prefix.length))
      if (base) return { base, ids, piece: { ...p, key: base.key } }
    }
  }
  return { base: g, ids: [], piece: p }
}

function artifactBase(key: string) {
  const item = artifactByKey.get(key)
  if (!item) return
  const base = key.endsWith('-h') ? artifactByKey.get(key.slice(0, -2)) : undefined
  return { item, base: base ?? item, reform: !!base }
}

export function railRequests(b: Build) {
  const basic = new Set<number>(),
    variants = new Set<number>()
  if (b.kind === 'life') {
    for (const row of lifeEquipment(b)) {
      if (row.id) (row.level ? variants : basic).add(row.id)
      const ladder=lifeLadder(row)
      if(ladder)for(const id of ladderMaterials(ladder))basic.add(id)
    }
    for (const stone of plannedLightstones(b)) if (stone.id) basic.add(stone.id)
    for (const id of b.crystals) if (id > 0) basic.add(id)
    return priceRequests([], [...basic], [...variants])
  }
  function request(p: Piece) {
    const { id, level } = lookupPiece(p, b.cls, emptyPrices)
    if (id) (level ? variants : basic).add(id)
  }
  for (const p of [...Object.values(b.gear), ...Object.values(b.extras ?? {})]) {
    if (!p) continue
    const { base, piece, ids } = basePiece(p, b.cls)
    request(piece)
    ids.forEach((id) => basic.add(id))
    const ladder=listedLadder(base,piece,b.cls)
    if(ladder)for(const id of ladderMaterials(ladder))basic.add(id)
    for (const path of enhancementPaths(base, piece, b.cls)) {
      for (const id of exchangeIds(path.base, b.cls)) variants.add(id)
      if (path.steps.length) {
        for (const id of marketIds(['memory', ...stackItems, ...path.steps.map((s) => s.material)])) basic.add(id)
      }
    }
  }
  for (const key of b.artifacts) {
    const artifact = artifactBase(key)
    if (artifact?.reform && artifact.base.id) {
      basic.add(artifact.base.id)
      basic.add(heraldCrystal)
    }
  }
  // Silver describes the replacement value of the build, excluding a
  // consumable session. Avoid requesting prices for the session here.
  return priceRequests([{ ...b, session: { ...b.session, ids: [] } }], [...basic], [...variants])
}

function valuation(groups: SilverGroup[], crystals: SilverItem[], pending: SilverItem[]) {
  // The percentage bar covers equipped pieces only. Preset and planned
  // values stay in the total without inflating the equipped artifact group.
  const equipmentTotal = groups.reduce((sum, g) => sum + g.total, 0)
  const preset = group('Crystal preset', crystals)
  const planned = group('Planned lightstones', pending)
  const total = equipmentTotal + preset.total + planned.total
  return {
    groups,
    preset,
    planned,
    total,
    missing: groups.reduce((sum, g) => sum + g.missing, preset.missing + planned.missing),
    empty: !crystals.length && !pending.length && groups.every((g) => g.items.every((item) => !item.lines.length)),
    shares: groups
      .filter((g) => g.total > 0)
      .map((g) => ({ name: g.name, value: g.total, percent: (g.total * 100) / equipmentTotal })),
  }
}

function lifeValuation(b: Build, book: QuoteBook) {
  const rows = lifeEquipment(b)
  const estimate=enhancementEstimator(book)
  const bySkill = new Map<string, SilverItem[]>()
  function cost(item: LifeSource, stone = false): Cost[] {
    if (!item.id) return []
    const price = item.level ? book.variants[item.id + ':' + item.level] : baseQuote(item.id, book).price
    return [{ label: stone ? 'Lightstones' : 'Market price', value: price, detail: stone ? item.name : undefined }]
  }
  for (const entry of rows) {
    const { group: name, slot, grade, icon, image, mark } = entry
    if (slot?.startsWith('lightstone')) continue
    const ladder=lifeLadder(entry)
    const enhanced=ladder&&listedEnhancement(ladder,entry.name,book,estimate)
    const lines = enhanced??cost(entry)
    const baseLines=lines.slice()
    if (slot === 'artifact1' || slot === 'artifact2') {
      const start = slot === 'artifact1' ? 1 : 3
      for (const stone of rows) {
        if (stone.group === name && (stone.slot === 'lightstone' + start || stone.slot === 'lightstone' + (start + 1)))
          lines.push(...cost(stone, true))
      }
    }
    const items = bySkill.get(name) ?? []
    items.push({
      key: name + '-' + slot,
      life: { id: entry.id, name: entry.name, level: entry.level ?? 0 },
      grade,
      icon,
      image,
      name: entry.name,
      mark,
      badge: enhanced?.[0]?.reference?'REF':enhanced?'ENH':entry.id ? 'MKT' : undefined,
      lines,
      baseLines,
      ...amount(lines),
    })
    bySkill.set(name, items)
  }
  return [...bySkill].map(([name, items]) => group(name, items))
}

export function railSilver(b: Build, book: QuoteBook) {
  const billRows = bill(b, book, 'planner')
  const crystals: SilverItem[] = billRows
    .filter((row) => row.part === 'Crystals')
    .map((row) => {
      const reference = row.source === crystalReferenceLabel
      const lines = [{ label: reference ? crystalReferenceLabel : row.id ? 'Market price' : 'Item price', value: row.price }]
      return {
        key: row.key,
        name: row.name,
        icon: crystalIconId(b.crystals[Number(row.key.slice(7))]),
        badge: reference ? 'REF' : row.id ? 'MKT' : undefined,
        lines,
        ...amount(lines),
      }
    })
  const pending = plannedLightstones(b).map(({ key, name, icon, id, skill }) => {
    const lines = [{ label: 'Lightstones', value: id ? book.prices[id] : undefined }]
    return { key, name: skill ? skill + ' · ' + name : name, icon, grade: 3, lines, ...amount(lines) }
  })
  if (b.kind === 'life') return valuation(lifeValuation(b, book), crystals, pending)
  const byKey = new Map(billRows.map((row) => [row.key, row]))
  const estimate = enhancementEstimator(book)
  function equipmentItem(key: string, p: Piece): SilverItem {
    const gear = pieceByKey.get(p.key)
    const { base, piece, ids } = basePiece(p, b.cls)
    const { price, source } = lookupPiece(piece, b.cls, book)
    const options = enhancementPaths(base, piece, b.cls).map((path) => {
      const lines = estimate(path, b.cls)
      return { lines, ...amount(lines) }
    })
    // Prefer a complete quote to a cheaper-looking partial route.
    const ladder=listedLadder(base,piece,b.cls)
    const enhanced=ladder&&listedEnhancement(ladder,itemName({...piece,cup:undefined},b.cls),book,estimate)
    const best = enhanced ? {lines:enhanced} : options.sort((a, b) => a.missing - b.missing || a.total - b.total)[0]
    const bound = source === 'Unpriced' && base && !marketId(base, b.cls)
    const lines: Cost[] = best
      ? best.lines
      : bound
        ? []
        : [
            {
              label: ids.length
                ? 'Base item cost'
                : source === 'Market'
                  ? 'Market price'
                  : source === 'Unpriced'
                    ? 'Item price'
                    : source,
              value: price,
            },
          ]
    for (const id of ids) lines.push(reformLine(id,book))
    const baseLines = lines.slice()
    const extras = billRows.filter((r) => r.part === 'Reforms' && r.key.startsWith(key + '-'))
    for (const row of extras) lines.push({ label: row.name, value: row.price })
    const badge =
      p.price !== undefined || source === 'Shared price'
        ? 'SET'
        : enhanced?.[0]?.reference?'REF': ids.length || p.cup
          ? 'RFM'
          : best
            ? 'ENH'
            : source === 'Market'
              ? 'MKT'
              : undefined
    return {
      key,
      name: itemName(p, b.cls),
      equipment: p,
      icon: pieceIcon(p, b.cls),
      grade: gearGrade(gear,b.cls),
      mark: enhanceMark(p),
      baseLines,
      badge,
      lines,
      ...amount(lines),
    }
  }
  function slotItem(slot: Slot) {
    const p = b.gear[slot]
    return p ? equipmentItem(slot, p) : empty(slot, labels[slot] ?? categoryNames[slotType[slot]])
  }
  const groups = slots.map(([name, keys]) => group(name, keys.map(slotItem)))
  const artifacts = b.artifacts.map((key, i): SilverItem => {
    const slot = 'artifact' + i
    const info = artifactBase(key)
    if (!info) return empty(slot, 'Artifact')
    const stones = b.stones.slice(i * 2, i * 2 + 2).flatMap((_, j) => byKey.get('stone' + (i * 2 + j)) ?? [])
    const lines: Cost[] = []
    if (info.base.id)
      lines.push({ label: info.reform ? 'Base item cost' : 'Market price', value: baseQuote(info.base.id, book).price })
    if (info.reform) lines.push(reformLine(heraldCrystal,book))
    const baseLines = lines.slice()
    for (const stone of stones) lines.push({ label: 'Lightstones', detail: stone.name, value: stone.price })
    const item = info.item
    return {
      key: slot,
      name: item.name,
      baseLines,
      icon: item.icon ?? item.id,
      badge: info.reform ? 'RFM' : item.id ? 'MKT' : undefined,
      grade: artifactGrade(item),
      lines,
      ...amount(lines),
    }
  })
  groups.push(group('Artifacts', artifacts))
  const extras = Object.entries(b.extras ?? {}).flatMap(([key, p]) => (p ? [equipmentItem(key, p)] : []))
  groups.push(group('Other', [slotItem('alchemy'), ...extras]))
  return valuation(groups, crystals, pending)
}
