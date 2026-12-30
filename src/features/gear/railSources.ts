import { addonEffects, byEffect } from './addons'
import { activeArtifacts, socketedStones, type Build, type Summary } from './build'
import { guildFame } from './character'
import {
  classPassives,
  commonPassives,
  guildPassives,
  learnedRank,
  passiveIcon,
  rankBonuses,
} from './characterPassives'
import { bartaliChapters, journals, questRows, journalTotals } from './characterJournals'
import { buffContributions } from './consumables'
import {
  activeCrystals,
  arenaSets,
  crystalSets,
  crystalSetCount,
  crystalOrder,
  crystalById,
  crystalIconId,
  crystalRarity,
} from './crystals'
import { classEmblemUrl, gearItemUrl } from './itemArtwork'
import { caphrasDetails, caphrasId } from './enhancing'
import {
  armorSets,
  cupVariant,
  equipmentName,
  gearGrade,
  listingById,
  pieceByKey,
  pieceLabel,
  pieceIcon,
  pieceStats,
  awakeningOffset,
  reforgeBonus,
  reforgeIcon,
  reforgeName,
  slotType,
  type Piece,
  type Slot,
} from './equipment'
import { artifactGrade, stoneIconId } from './lightstones'
import { findBuilderSet, socketItem, socketSpecial } from './builderLightstones'
import { lifeSources } from './lifeGear'
import { buffIconUrl, skillIconUrl } from './loadoutArtwork'
import { arenaByKey, arenaIconId } from './solare'
import { add, entries, type Stats } from './stats'
import { wheelSlots } from './wheelLayout'

export type StatSource = {
  name: string
  stats: Stats
  icon?: number
  image?: string
  grade?: number
  // The comparison exposes individual chapters, ranks and thresholds.
  // The compact hover groups them under the corresponding in-game label.
  caption?: string
  preset?: 'crystals' | 'consumables'
  effects?: Record<string, number>
  derivedSource?: 'Class' | 'Combat type' | 'Equipment' | 'Lightstone set' | 'Critical Hit Level'
  awakeningOffset?: number
}

export function itemName(piece: Piece, cls: string) {
  const gear = pieceByKey.get(piece.key)
  return gear
    ? equipmentName((piece.cup && cupVariant.get(gear.key)) || gear, cls)
    : (piece.listing && listingById.get(piece.listing)?.name) || pieceLabel(piece, cls)
}

function passiveSources(b: Build) {
  const skills = [...guildPassives, ...(classPassives[b.cls] ?? []), ...commonPassives]
  const parts: StatSource[] = []
  for (const skill of skills) {
    const rank = learnedRank(b, skill)
    if (!rank) continue
    const caption =
      skill.category === 'guild' ? 'Guild Passive' : skill.ranks.length > 1 ? skill.name + ' I' : undefined
    parts.push({ name: skill.name, caption, image: passiveIcon(skill), stats: rankBonuses(skill, rank) })
  }
  const fame = guildFame.filter((g) => b.fame >= g.min).map((g) => ({ ...g, caption: 'Guild Fame' }))
  const index = parts.findIndex((p) => p.caption !== 'Guild Passive')
  parts.splice(index < 0 ? parts.length : index, 0, ...fame)
  return parts
}

// Short identifiers in the builder's source hover. The full family and
// threshold are retained for comparison and for the equipment inspector.
const setNames: Record<string, string> = {
  'Boss Gear': 'boss',
  "Dead God's Armor": 'godarmor',
  "Hercules' Might": 'hercule',
  "Heve's Strength": 'heve',
  "Fortuna's Luck": 'fortuna',
  "Loure's Lost": 'loure',
  Grána: 'grana',
  Deboreka: 'debo',
  "Asula's Crimson Eye": 'asula',
}
function setCaption(family: string) {
  return (setNames[family] ?? family.toLowerCase().replaceAll(' ', '')) + ': Set'
}

function equipmentSources(b: Build, alchemy: Stats) {
  const parts: StatSource[] = []
  const sets = new Map<string, number>()
  const arena = new Map<number, number>()
  const artifacts = activeArtifacts(b)
  const stones = socketedStones(b)
  for (const slot of wheelSlots) {
    if (slot === 'artifact1' || slot === 'artifact2') {
      const index = slot === 'artifact1' ? 0 : 1
      const a = artifacts[index]
      if (!a) continue
      parts.push({ name: a.name, stats: a.stats, icon: a.icon ?? a.id, grade: artifactGrade(a) })
      for (const id of stones.slice(index * 2, index * 2 + 2)) {
        const stone = socketItem(id)
        if (stone)
          parts.push({
            name: stone.name,
            stats: stone.stats,
            icon: stoneIconId(id),
            effects: socketSpecial(id),
            grade: 3,
          })
      }
      continue
    }
    const piece = Object.hasOwn(slotType, slot) ? b.gear[slot as Slot] : b.extras?.[slot]
    if (!piece) continue
    const gear = pieceByKey.get(piece.key)
    const name = itemName(piece, b.cls)
    const grade = gearGrade(gear, b.cls)
    // A reformed item includes the cup. Caphras and weapon sockets have
    // their own lines after it, using the art of the selected material.
    const base = pieceStats({ ...piece, caphras: undefined, reforges: undefined, solare: undefined }, b.cls)
    parts.push({
      name,
      grade,
      icon: pieceIcon(piece, b.cls),
      derivedSource: 'Equipment',
      awakeningOffset: awakeningOffset(piece, b.cls),
      stats: slot === 'alchemy' ? add(base, alchemy) : base,
    })
    const cap = piece.caphras && caphrasDetails(gear, piece)
    if (cap) parts.push({ name: name + ': Caphras', icon: caphrasId, grade: 4, stats: cap.stats })
    for (const id of piece.reforges ?? [])
      parts.push({ name: reforgeName(id), icon: reforgeIcon(id), grade: 5, stats: reforgeBonus(id) })
    for (const id of piece.solare ?? []) {
      const stone = arenaByKey.get(id)
      if (!stone) continue
      const art = { icon: arenaIconId(stone.key), grade: 5 }
      parts.push({ name: stone.name, stats: stone.stats, ...art })
      const count = (arena.get(id) ?? 0) + 1
      arena.set(id, count)
      const set = arenaSets.find((s) => s.key === id && s.count === count)
      if (set)
        parts.push({
          name: '[AoS] ' + set.family + ' ' + count + '-Set',
          caption: stone.name + ': Set',
          stats: set.stats,
          ...art,
        })
    }
    for (const family of gear?.sets ?? []) {
      const size = (sets.get(family) ?? 0) + 1
      sets.set(family, size)
      const set = armorSets.find((s) => s.family === family && s.size === size)
      if (set) parts.push({ name: family + ' ' + size + '-Set', caption: setCaption(family), stats: set.stats, grade })
    }
  }
  const set = findBuilderSet(stones)
  if (set)
    parts.push({
      name: set.name,
      caption: set.name.replaceAll(':', ''),
      stats: set.stats,
      derivedSource: 'Lightstone set',
    })
  return parts
}

function crystalSources(b: Build) {
  const ids = activeCrystals(b.crystals, b.gear, b.unlocks)
  const parts: StatSource[] = []
  const seen: number[] = []
  for (const i of crystalOrder) {
    const id = ids[i]
    const item = crystalById.get(id)
    if (!item) continue
    const art = { icon: crystalIconId(id), grade: crystalRarity(id), preset: 'crystals' as const }
    parts.push({ name: item.name, stats: item.stats, ...art })
    seen.push(id)
    // A mixed HAN / Ultimate set uses the icon and label of the crystal
    // that reached this threshold. Ignore unrelated later sockets.
    for (const set of crystalSets) {
      if (!crystalSetCount([id], set.group) || crystalSetCount(seen, set.group) !== set.count) continue
      parts.push({ name: set.group + ' ' + set.count + '-Set', caption: item.name + ': Set', stats: set.stats, ...art })
    }
  }
  return parts
}

function familySources(selected: string[]) {
  const parts: StatSource[] = journals.filter((j) => selected.includes(j.key))
  for (const { name, pages } of [...bartaliChapters, ...questRows]) {
    const keys = pages.filter((p) => selected.includes(p.key) && !selected.includes(p.series)).map((p) => p.key)
    if (!keys.length) continue
    const { inventory, ...stats } = journalTotals(keys)
    parts.push({
      name: name.startsWith('Chapter') ? 'Igor Bartali · ' + name : name,
      stats,
      effects: inventory ? { 'Inventory Slots': inventory } : undefined,
    })
  }
  return parts.map((part) => ({ ...part, caption: 'Journals & Quests' }))
}

// Itemize a source only when it reconciles with the shared calculator.
// New sources added by other planners still appear by name automatically.
export function railSources(b: Build, s: Summary) {
  const { stamina, weight, hp, resource } = s.sources.Fitness ?? {}
  const details: Record<string, StatSource[]> = {
    'Warm Sun': [{ name: 'Warm Sun', caption: 'Sun (Server Buff)', stats: s.sources['Warm Sun'] }],
    'Soft Moon': [{ name: 'Soft Moon', caption: 'Moon (Server Buff)', stats: s.sources['Soft Moon'] }],
    Fitness: [
      { name: 'Fitness Breath', stats: { stamina: stamina ?? 0 } },
      { name: 'Fitness Strength', stats: { weight: weight ?? 0 } },
      { name: 'Fitness Health', stats: { hp: hp ?? 0, resource: resource ?? 0 } },
    ],
    Equipment: equipmentSources(b, s.sources['Alchemy effect'] ?? {}),
    'Family rewards': familySources(b.journal),
    'Passive skills': passiveSources(b),
    'Life gear': lifeSources(b).map(({ name, stats, grade, image, icon, effects, recipe, setFamily }) => ({
      name,
      caption: setFamily ? setCaption(setFamily) : recipe ? name.replaceAll(':', '') : undefined,
      derivedSource: recipe ? 'Lightstone set' : undefined,
      stats,
      grade,
      image,
      effects,
      // Some amplified Wind lightstones use shared art with a different
      // market ID. Keep the loadout's selected image in those cases.
      icon: icon && image && image !== gearItemUrl(icon) ? undefined : icon,
    })),
    Crystals: crystalSources(b),
    Consumables: b.buffsOn
      ? buffContributions(b.session.ids).map(({ item, stats }) => ({
          name: item.name,
          stats,
          grade: item.rarity,
          preset: 'consumables',
          icon: item.id > 0 ? item.id : undefined,
          image: item.id < 0 ? buffIconUrl(item.id) : undefined,
        }))
      : [],
    'Skill add-ons': b.addonsOn
      ? addonEffects(b.addons, b.level).unique.flatMap((k) => {
          const item = byEffect.get(k)
          const skill = b.addons.find((a) => a.effects.includes(k))?.skill
          return item
            ? [
                {
                  name: 'Add-on · ' + item.label,
                  stats: item.stats,
                  image: skill ? skillIconUrl(b.cls, skill) : undefined,
                },
              ]
            : []
        })
      : [],
  }
  // These categories interleave in the wheel (each artifact is immediately
  // followed by its stones). Verify the combined sum before exposing them.
  const totals = { ...s.sources }
  function combine(group: string, keys: string[]) {
    totals[group] = add(totals[group], ...keys.map((k) => totals[k]))
    for (const key of keys) delete totals[key]
  }
  combine('Equipment', ['Gear sets', 'Alchemy effect', 'Artifacts', 'Lightstones'])
  combine('Passive skills', ['Guild fame'])
  const sources: StatSource[] = []
  const first = [
    'Fitness',
    'Warm Sun',
    'Soft Moon',
    'Happy Black Spirit',
    'Class',
    'Level 56',
    'Level 60',
    'Level',
    'Family rewards',
    'Passive skills',
    'Equipment',
    'Life gear',
    'Consumables',
    'Crystals',
  ]
  const order = [...first, ...Object.keys(totals).filter((k) => !first.includes(k))]
  for (const name of order) {
    const stats = totals[name]
    const parts = details[name]
    if (!stats || (!entries(stats).length && !parts?.some((p) => p.effects && Object.keys(p.effects).length))) continue
    if (parts?.length) {
      const combined = add(...parts.map((p) => p.stats))
      if (
        entries(stats).every(([k, n]) => Math.abs((combined[k] ?? 0) - n) < 1e-6) &&
        entries(combined).every(([k, n]) => Math.abs((stats[k] ?? 0) - n) < 1e-6)
      ) {
        sources.push(...parts)
        continue
      }
    }
    sources.push({
      name: name === 'Level' ? 'Level ' + b.level : name === 'Critical Hit Level' ? 'Crit Level to Crit Chance' : name,
      stats,
      derivedSource: name === 'Class' || name === 'Combat type' || name === 'Critical Hit Level' ? name : undefined,
      image: name === 'Class' ? classEmblemUrl(b.cls) : undefined,
    })
  }
  return sources
}
