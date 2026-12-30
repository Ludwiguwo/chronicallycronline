import gear from '../../gear/catalog/items.json' with { type: 'json' }
import { utilityListings } from '../../gear/utilityListings.ts'
import { weaponModels } from '../../gear/weapons.ts'
import { types, stoneName, stoneId, growth, type StoneType } from './alchemy.ts'
import { accessory, choices, choiceOf, legacyChoice, costUrl, gradeNumber, type Choice } from './catalog.ts'
import { choiceIcon } from './catalog.ts'

export type Item = {
  id: string
  name: string
  subtype: string
  icon: number
  choice?: Choice
  stone?: StoneType
  market?: number
  sim?: string
  classes?: string[]
  legacy?: boolean
  startNames?: string[]
}
const map = new Map<string, Item>()
function add(item: Item) {
  if (!map.has(item.id)) map.set(item.id, item)
}
const weapons = ['main', 'awake', 'sub']
const armor = ['helmet', 'chest', 'gloves', 'shoes']
const accessories = ['necklace', 'ear', 'ring', 'belt']
const parts = ['Necklace', 'Earring', 'Ring', 'Belt']
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/-$/, '')
const simple = (s: string) =>
  s
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
const handNames = ['Mainhand', 'Awakening', 'Offhand']
const subtype = (s: string) => (s === 'ear' ? 'Earring' : s === 'chest' ? 'Armor' : s[0].toUpperCase() + s.slice(1))
const bsId = (id: number) =>
  [715001, 715017, 731101, 735001].includes(id)
    ? 'blackstar-' + [715001, 715017, 731101, 735001].indexOf(id)
    : 'blackstar-item-' + id

for (const c of choices) {
  if (accessory(c.family) || c.family === 'apeiron' || c.family === 'ekleta') {
    const part =
      c.family === 'ekleta' || c.family === 'apeiron'
        ? parts[[0, 2, 1, 3][c.index]]
        : c.label === 'Ogre Ring' || (c.market >= 11600 && c.market < 11800)
          ? 'Necklace'
          : c.market < 12000
            ? 'Earring'
            : c.market < 12200
              ? 'Ring'
              : 'Belt'
    add({
      id: c.id,
      name: c.label,
      choice: c,
      subtype: part,
      icon: choiceIcon(c),
      market: c.market || undefined,
      sim: accessory(c.family) ? undefined : c.family + '-' + parts.indexOf(part),
    })
  }
}
for (const g of gear) {
  const family = g.family,
    hand = weapons.indexOf(g.type),
    slot = armor.indexOf(g.type)
  if (hand !== -1) {
    const legacy = family === 'Godr-Ayed',
      tuvala = family === 'Tuvala'
    if (!['Godr-Ayed', 'Sovereign', 'Blackstar', 'Tuvala'].includes(family)) continue
    const choice = legacy
      ? legacyChoice
      : tuvala
        ? choiceOf('tuvala')
        : choices.find((c) => c.family === family.toLowerCase() && c.index === hand)
    if (!choice) continue
    const models = Object.entries((g.models ?? {}) as Record<string, (string | number)[]>).map(([cls, a]) => ({
      name: String(a[0]),
      icon: Number(a[1]),
      market: Number(a[2]),
      cls,
    }))
    if (!models.length) models.push({ name: g.name, icon: g.icon, market: g.id ?? 0, cls: '' })
    for (const { name, icon, market, cls } of models) {
      if (!name.startsWith(family + ' ') && !(tuvala && name.startsWith("Combatant's Tuvala "))) continue
      if (legacy && ['Godr-Ayed Wraith Scythe', 'Godr-Ayed Hexround'].includes(name)) continue
      const id = slug(name),
        known = map.get(id)
      if (known && cls) {
        if (!known.classes?.includes(cls)) known.classes?.push(cls)
        continue
      }
      const sim = legacy
        ? undefined
        : tuvala
          ? 'tuvala-weapon-' + hand
          : family === 'Blackstar'
            ? bsId(market)
            : 'sovereign-' + hand
      add({
        id,
        choice,
        legacy,
        icon,
        market: market || undefined,
        name,
        classes: cls ? [cls] : [],
        subtype: handNames[hand],
        sim,
      })
    }
  } else if (slot !== -1) {
    const key = family === 'Slumbering Origin' ? 'slumbering' : family.toLowerCase()
    if (!['edana', 'tuvala', 'slumbering', 'boss'].includes(key)) continue
    const c = choiceOf(key)!
    const part =
      key === 'slumbering'
        ? [1, 0, 2, 3][slot]
        : key === 'boss'
          ? [11014, 11017, 11015, 11102, 11103, 11016, 11013, 11101].indexOf(g.id ?? 0)
          : slot
    if (part < 0) continue
    const sim = key === 'tuvala' ? 'tuvala-armor-' + part : key + '-' + part
    add({
      id: g.key,
      choice: c,
      name: g.name,
      subtype: subtype(g.type) + (g.key.endsWith('-eva') ? ' · Evasion' : ''),
      icon: g.icon,
      market: g.id,
      sim,
    })
  } else if (family === 'Kharazad' && accessories.includes(g.type)) {
    add({
      id: g.key,
      choice: choiceOf('kharazad'),
      name: g.name,
      subtype: subtype(g.type),
      icon: g.icon,
      sim: 'kharazad-' + accessories.indexOf(g.type),
    })
  }
}
// Some removed weapons no longer have individual model entries in the editor.
// Their names still occur in the corresponding class weapon table.
for (const [cls, c] of Object.entries(weaponModels))
  c.names.forEach((s, i) => {
    if (!s || cls === 'Agent' || ['Wraith Scythe', 'Hexround'].includes(s)) return
    const name = 'Godr-Ayed ' + s
    add({ id: slug(name), name, choice: legacyChoice, icon: 0, subtype: handNames[i], legacy: true, classes: [cls] })
  })
for (const [i, part] of parts.entries())
  for (const [key, name, id] of [
    ['preonne', 'Preonne', 705533],
    ['manos', 'Manos', 705509],
  ] as const)
    add({
      id: key + '-' + i,
      choice: choiceOf(key),
      name: name + ' ' + part,
      subtype: part,
      icon: id + i,
      market: id + i,
      sim: key === 'preonne' ? 'preonne-' + i : undefined,
    })
for (const [slot, list] of Object.entries(utilityListings))
  for (const [id, name] of list) {
    if (name.startsWith('Manos ') && (slot.endsWith('.clothes') || slot.endsWith('.tool'))) {
      const clothes = slot.endsWith('.clothes')
      add({
        id: 'life-' + id,
        choice: choiceOf(clothes ? 'manos-armor' : 'manos-tool'),
        name,
        subtype: clothes ? 'Life clothes' : 'Life tool',
        icon: id,
        market: id,
      })
    }
    if (name.includes("Falasi's "))
      add({
        id: 'ship-' + id,
        choice: choiceOf('carrack'),
        name,
        subtype: 'Ship ' + slot.split('.')[1],
        icon: id,
        market: id,
      })
  }
for (const t of types)
  add({
    id: 'stone-' + t,
    name: 'Alchemy Stone of ' + stoneName(t),
    icon: stoneId(t, 0),
    subtype: 'Alchemy stone',
    stone: t,
  })
export const benchItems = [...map.values()]
export const itemById = (id?: string | null) => (id ? map.get(id) : undefined)
const listings = new Map<number, Item>(),
  names = new Map<string, Item>()
for (const item of benchItems) {
  if (item.market && !listings.has(item.market)) listings.set(item.market, item)
  const key = simple(item.name)
  if (!names.has(key)) names.set(key, item)
}
export const itemForMarket = (id: number) => listings.get(id)
export function itemForChoice(c: Choice, preferred?: string | null) {
  const item = itemById(preferred)
  return item?.choice === c
    ? item
    : (benchItems.find((x) => x.choice === c && (!c.market || x.market === c.market)) ??
        benchItems.find((x) => x.choice === c))
}
export function lookupItem(name: string) {
  const key = simple(
    name.replace(/^(?:(?:Fiery|Earthshaking|Storm Devoured|Arboreal|Clouded|Starlit|Moonlit|Tidal|Nightfallen) )+/, ''),
  )
  return names.get(key)
}
export function searchItems(query: string, removed: boolean) {
  const term = simple(query)
  if (!removed && term.length < 2) return []
  const terms = term.split(' ')
  const rows = benchItems.filter(
    (i) =>
      !!i.legacy === removed &&
      terms.every((w) => simple([i.name, i.subtype, i.choice?.name, ...(i.classes ?? [])].join(' ')).includes(w)),
  )
  return rows
    .sort(
      (a, b) =>
        Number(simple(b.name) === term) - Number(simple(a.name) === term) ||
        Number(simple(b.name).startsWith(term)) - Number(simple(a.name).startsWith(term)) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, removed ? rows.length : 24)
}
export const stoneStages = ['Polished', ...growth.map((g) => g.name)]
export const stageNames = (item: Item) => item.choice?.stages ?? stoneStages
export function startingGrades(item: Item) {
  const stages = stageNames(item)
  return item.choice?.stages[1] === '+8'
    ? ['Base', ...Array.from({ length: 7 }, (_, i) => '+' + (i + 1)), ...stages.slice(1)]
    : stages
}
export function startIndex(item: Item, grade: string) {
  return Math.max(0, stageNames(item).indexOf(grade))
}
export const workshopUrl = (item: Item, stage = 0, grade?: string) =>
  '/enhancing-simulator/workshop?' +
  new URLSearchParams({ item: item.id, start: grade ?? stageNames(item)[stage] ?? stageNames(item)[0] })
export function itemCostUrl(item: Item, from: number, to?: number, context: Record<string, string> = {}) {
  if (!item.choice || item.legacy) return workshopUrl(item, from)
  return costUrl(item.choice, from, to ?? item.choice.steps.length, { item: item.id, ...context })
}
export function levelOf(item: Item, marketGrade: number) {
  const c = item.choice
  if (!c || !marketGrade) return 0
  return c.steps.findIndex((s, i) => gradeNumber(c, i + 1) === marketGrade) + 1
}
