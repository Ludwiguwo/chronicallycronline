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
import { buffById } from './consumables'
import { activeCrystals, arenaBonuses, crystalBonuses, crystalById, crystalIconId } from './crystals'
import { classEmblemUrl, gearItemUrl } from './itemArtwork'
import { caphrasDetails, caphrasId } from './enhancing'
import {
  activeGearSets,
  cups,
  cupVariant,
  equipmentName,
  listingById,
  pieceByKey,
  pieceLabel,
  pieceIcon,
  pieceStats,
  profileFor,
  reforgeBonus,
  reforgeIcon,
  reforgeRows,
  type Piece,
} from './equipment'
import { stoneIconId } from './lightstones'
import { findBuilderSet, socketItem, socketSpecial } from './builderLightstones'
import { lifeSources } from './lifeGear'
import { buffIconUrl, skillIconUrl } from './loadoutArtwork'
import { arenaByKey, arenaIconId } from './solare'
import { add, entries, statNames, type Stats } from './stats'

export type StatSource = {
  name: string
  stats: Stats
  icon?: number
  image?: string
  effects?: Record<string, number>
  derivedSource?: 'Class' | 'Combat type' | 'Equipment'
  awakeningOffset?: number
}

export function itemName(piece: Piece, cls: string) {
  const gear = pieceByKey.get(piece.key)
  return gear
    ? equipmentName((piece.cup && cupVariant.get(gear.key)) || gear, cls)
    : (piece.listing && listingById.get(piece.listing)?.name) || pieceLabel(piece, cls)
}

function passiveSources(b: Build) {
  const skills = [...guildPassives, ...commonPassives, ...(classPassives[b.cls] ?? [])]
  return skills.flatMap((skill) => {
    const rank = learnedRank(b, skill)
    if (!rank) return []
    return [{ name: skill.name, image: passiveIcon(skill), stats: rankBonuses(skill, rank) }]
  })
}

function equipmentSources(piece: Piece, cls: string): StatSource[] {
  const gear = pieceByKey.get(piece.key)
  // The Stats breakdown reports one less than the sheet for these exact
  // Sovereign awakening ranges. The Fiery ranges, Caps and the build's
  // raw midpoint are unaffected. Keep this a display-only difference.
  const range =
    gear?.family === 'Sovereign' && gear.type === 'awake' ? profileFor(gear, cls).ranges?.[piece.level] : undefined
  const offset =
    range && range[0] === 128 + 2 * piece.level && range[1] === range[0] + 11 && [8, 9, 10].includes(piece.level)
      ? -1
      : 0
  const sources: StatSource[] = [
    {
      name: itemName(piece, cls),
      icon: pieceIcon(piece, cls),
      derivedSource: 'Equipment',
      awakeningOffset: offset,
      stats: pieceStats({ ...piece, caphras: undefined, cup: undefined, reforges: undefined, solare: undefined }, cls),
    },
  ]
  const cap = piece.caphras && caphrasDetails(pieceByKey.get(piece.key), piece)
  if (cap) sources.push({ name: 'Caphras Level ' + piece.caphras, icon: caphrasId, stats: cap.stats })
  const cup = cups.find((c) => c.id === piece.cup)
  if (cup) sources.push({ name: cup.name, icon: cup.id, stats: cup.stats })
  for (const id of piece.solare ?? []) {
    const stone = arenaByKey.get(id)
    if (stone) sources.push({ name: stone.name, icon: arenaIconId(stone.key), stats: stone.stats })
  }
  for (const id of piece.reforges ?? [])
    sources.push({
      name: (id >= 11 ? 'HAN ' : '') + 'Reforge · ' + statNames[reforgeRows[id % 11][0]],
      icon: reforgeIcon(id),
      stats: reforgeBonus(id),
    })
  return sources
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
  return parts
}

// Itemize a source only when it reconciles with the shared calculator.
// New sources added by other planners still appear by name automatically.
export function railSources(b: Build, s: Summary) {
  const crystals = activeCrystals(b.crystals, b.gear, b.unlocks)
  const stones = socketedStones(b)
  const set = findBuilderSet(stones)
  const details: Record<string, StatSource[]> = {
    Equipment: [...Object.values(b.gear), ...Object.values(b.extras ?? {})].flatMap((piece) =>
      piece ? equipmentSources(piece, b.cls) : [],
    ),
    'Gear sets': [
      ...activeGearSets(b.gear).map((x) => ({ name: x.family + ' ' + x.size + '-Set', stats: x.stats })),
      ...arenaBonuses(b.gear).map((x) => ({
        name: '[AoS] ' + x.family + ' ' + x.count + '-Set',
        icon: arenaIconId(x.key),
        stats: x.stats,
      })),
    ],
    'Family rewards': familySources(b.journal),
    'Passive skills': passiveSources(b),
    'Life gear': lifeSources(b).map(({ name, stats, image, icon, effects }) => ({
      name,
      stats,
      image,
      effects,
      // Some amplified Wind lightstones use shared art with a different
      // market ID. Keep the loadout's selected image in those cases.
      icon: icon && image && image !== gearItemUrl(icon) ? undefined : icon,
    })),
    'Guild fame': guildFame.filter((g) => b.fame >= g.min),
    Artifacts: activeArtifacts(b).flatMap((a) => (a ? [{ name: a.name, stats: a.stats, icon: a.icon ?? a.id }] : [])),
    Lightstones: [
      ...stones.flatMap((id) => {
        const stone = socketItem(id)
        return stone ? [{ name: stone.name, stats: stone.stats, icon: stoneIconId(id), effects:socketSpecial(id) }] : []
      }),
      ...(set ? [set] : []),
    ],
    Crystals: [
      ...crystals.flatMap((id) => {
        const item = crystalById.get(id)
        return item ? [{ name: item.name, stats: item.stats, icon: crystalIconId(id) }] : []
      }),
      ...crystalBonuses(crystals).map((x) => ({ name: x.group + ' ' + x.count + '-Set', stats: x.stats })),
    ],
    Consumables: b.buffsOn
      ? b.session.ids.flatMap((id) => {
          const item = buffById.get(id)
          return item
            ? [
                {
                  name: item.name,
                  stats: item.stats,
                  icon: id > 0 ? id : undefined,
                  image: id < 0 ? buffIconUrl(id) : undefined,
                },
              ]
            : []
        })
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
  const sources: StatSource[] = []
  const first = ['Happy Black Spirit', 'Class', 'Level 56', 'Level 60']
  const order = [...first, ...Object.keys(s.sources).filter((k) => !first.includes(k))]
  for (const name of order) {
    const stats = s.sources[name]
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
    if (name === 'Alchemy effect' && b.gear.alchemy)
      sources.push({ name: itemName(b.gear.alchemy, b.cls), stats, icon: pieceIcon(b.gear.alchemy, b.cls) })
    else
      sources.push({
        name:
          name === 'Level' ? 'Level ' + b.level : name === 'Critical Hit Level' ? 'Crit Level to Crit Chance' : name,
        stats,
        derivedSource: name === 'Class' || name === 'Combat type' ? name : undefined,
        image: name === 'Class' ? classEmblemUrl(b.cls) : undefined,
      })
  }
  return sources
}
