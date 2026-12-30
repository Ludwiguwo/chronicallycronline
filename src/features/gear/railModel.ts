import type { Build, Summary } from './build'
import { combatProfile, trades } from './character'
import { fortRepairReduction, masteryIcons } from './characterProgress'
import { specialEffects } from './lifeBuilderItems'
import { magicDrAdjustment } from './railBase'
import { damageTypes, defenseKeys, weaponTotals } from './railCaps'
import { railSources, type StatSource } from './railSources'
import { statKeys, statNames, unit, type Stat, type Stats } from './stats'

type SourceLabel = Pick<StatSource, 'name' | 'icon' | 'image' | 'grade' | 'caption'>
export type Contribution = SourceLabel & { value: number; count: number }
export type StatRow = { name: string; value: number; unit: string; parts: Contribution[] }
export type StatGroup = { name: string; rows: StatRow[] }
// The outfit and lightstone rows have the same title but different units.
// Preserve existing favorite keys for all other stats.
export function statRowKey(row: StatRow) {
  return row.name === statNames.jump && row.unit === 'm' ? statNames.jumpMeters : row.name
}

type RailKey =
  | Stat
  | 'classDr'
  | 'magicClassDr'
  | 'classResistance'
  | 'bracketAP'
  | 'bracketAAP'
  | 'monsterAP'
  | 'monsterAAP'
  | 'drRate'
  | 'gatheringTime'
  | 'fortRepair'
  | 'sheetAP'
  | 'sheetAAP'
  | `effect:${string}`
type Details = SourceLabel & Pick<StatSource, 'preset'> & { stats: Partial<Record<RailKey, number>> }

export function formatStat(n: number, suffix = '') {
  // The guest Stats column floors time reductions at two decimal places.
  // Preserve the actual values for sums, item descriptions and calculations.
  if (suffix === ' sec' && n < 0) return String(Math.floor(n * 100) / 100) + suffix
  return String(Number(n.toFixed(2))) + suffix
}

// These keys split the shared totals for presentation. For example, an
// item's DR already includes hidden DR. Show both parts without adding it
// twice. Class DR appears in the three typed totals, not the equipment row.
function breakdown(b: Build, summary: Summary, fractional: boolean) {
  const sources: Details[] = [{ name: 'Base Gathering Time', stats: { gatheringTime: 3 } }]
  const afterBrackets: Details[] = []
  let gatheringTool: Details | undefined
  for (const source of railSources(b, summary)) {
    if (source.derivedSource === 'Combat type') continue
    const { name, icon, image, grade, caption, preset } = source
    const row: Details = { name, icon, image, grade, caption, preset, stats: { ...source.stats } }
    const s = row.stats
    // The Stats tooltip floors each weapon separately, even if the two
    // half-points carry into the next bracket on the character sheet.
    if (source.derivedSource === 'Equipment') {
      if (source.awakeningOffset && s.awake) s.awake += source.awakeningOffset
      for (const key of ['main', 'awake', 'sheet'] as const) {
        const n = s[key]
        if (n !== undefined && !fractional) s[key] = Math.floor(n)
      }
    }
    for (const [label, value] of Object.entries(source.effects ?? {})) {
      if (label === 'Gathering Time') {
        // Only the best equipped tool contributes its time adjustment.
        // The three hoes list −11 while the other tools list +11.
        if (!gatheringTool || -value < gatheringTool.stats.gatheringTime!) {
          if (gatheringTool) delete gatheringTool.stats.gatheringTime
          s.gatheringTime = -value
          gatheringTool = row
        }
      } else s[`effect:${label}`] = value
    }
    if (source.derivedSource === 'Class') {
      s.classResistance = s.resist
      s.resist = 0
      s.classDr = s.dr
      s.magicClassDr = (s.dr ?? 0) + magicDrAdjustment(b.cls)
      s.dr = 0
      s.hiddenEva = s.eva
      s.eva = 0
    } else {
      if (s.hiddenDr) s.dr = (s.dr ?? 0) - s.hiddenDr
      if (s.hiddenEva) s.eva = (s.eva ?? 0) - s.hiddenEva
    }
    if (source.derivedSource === 'Lightstone set' || source.derivedSource === 'Critical Hit Level') {
      afterBrackets.push(row)
    } else sources.push(row)
  }
  const main = weaponTotals(summary, false)
  const awake = weaponTotals(summary, true)
  const raw = summary.stats
  // Manual adjustments can contain fractions or push sheet AP below zero.
  function adjustment(key: 'main' | 'awake') {
    const total = sources.reduce((sum, row) => sum + (row.stats.sheet ?? 0) + (row.stats[key] ?? 0), 0)
    return Math.max(0, fractional ? total : Math.floor(total)) - total
  }
  sources.push(
    { name: 'Sheet rounding', stats: { sheetAP: adjustment('main'), sheetAAP: adjustment('awake') } },
    {
      name: 'Brackets',
      stats: { bracketAP: main.bracket, bracketAAP: awake.bracket, dr: summary.dr - raw.dr, drRate: summary.dpRate },
    },
    { name: 'Monster AP Brackets', stats: { monsterAP: main.monsterBracket } },
    { name: 'Monster AAP Brackets', stats: { monsterAAP: awake.monsterBracket } },
    ...afterBrackets,
  )
  const gatheringTime = sources.reduce((sum, row) => sum + (row.stats.gatheringTime ?? 0), 0)
  if (gatheringTime < 1) sources.push({ name: 'Minimum gathering time', stats: { gatheringTime: 1 - gatheringTime } })
  for (const [index, trade] of trades.entries()) {
    if (!b.life[index]) continue
    const key = trade.toLowerCase() + 'Mastery'
    const mastery: RailKey = trade === 'Trading' ? 'effect:Trading Mastery' : (key as Stat)
    sources.push({
      name: (trade === 'Barter' ? 'Bartering' : trade) + ' Level',
      caption: 'Mastery',
      image: '/gear/mastery/mast' + masteryIcons[index] + '.png',
      stats: { [mastery]: b.life[index], fortRepair: fortRepairReduction(b.life[index], b.lifeRanks?.[index]) },
    })
  }
  return sources
}

function contributions(sources: Details[], keys: RailKey[]) {
  const parts = new Map<string, Contribution>()
  function include(source: Details, key: RailKey) {
    const value = source.stats[key]
    if (!value) return
    const part = parts.get(source.name)
    if (part) {
      part.count++
      part.value += value
    } else {
      const { name, icon, image, grade, caption } = source
      parts.set(name, { name, icon, image, grade, caption, value, count: 1 })
    }
  }
  for (let i = 0; i < sources.length;) {
    const source = sources[i]
    if (!source.preset || keys.length === 1) {
      for (const key of keys) include(source, key)
      i++
      continue
    }
    // A preset groups like effects in first-seen order. For example, putting
    // Girin's Tear first lists the monster-specific bonuses before general AP.
    let end = i
    const effects = new Set<RailKey>()
    while (sources[end]?.preset === source.preset) {
      for (const key of keys) if (sources[end].stats[key]) effects.add(key)
      end++
    }
    for (const key of effects) for (let j = i; j < end; j++) include(sources[j], key)
    i = end
  }
  return [...parts.values()]
}

// Keep the full source list available for side-by-side comparisons.
// The small hover folds matching thresholds and all journal pages together.
export function statTooltip(row: StatRow) {
  const compact = new Map<string, Contribution & { detail?: string }>()
  for (const part of row.parts) {
    const name =
      part.caption === 'Mastery' && row.name === 'Fort Repair Time Reduction'
        ? 'Repair Time'
        : (part.caption ?? part.name)
    const prior = compact.get(name)
    if (prior) {
      prior.value += part.value
      prior.count += part.count
      if (prior.detail) prior.detail += ', ' + part.name
    } else compact.set(name, { ...part, name, detail: part.name !== name ? part.name : undefined })
  }
  const journal = compact.get('Journals & Quests')
  if (journal) journal.count = 1
  // The hover reports raw tool time. The stat row and comparison use
  // the one-second minimum, which we show separately in the footer.
  const adjustment = compact.get('Minimum gathering time')
  if (adjustment) compact.delete(adjustment.name)
  return {
    parts: [...compact.values()],
    value: row.value - (adjustment?.value ?? 0),
    minimum: adjustment ? row.value : undefined,
  }
}

export function railStats(
  b: Build,
  summary: Summary,
  fractional = false,
  includeCombat = b.kind !== 'life',
): StatGroup[] {
  return statSections(breakdown(b, summary, fractional), includeCombat, b)
}

// The preset editor summarizes only the selected items. Share the Stats
// labels, units and presentation order without adding class or bracket AP.
export function presetStatGroups(stats: Stats, includeEmpty = false): StatGroup[] {
  const values = { ...stats }
  if (values.hiddenDr) values.dr = (values.dr ?? 0) - values.hiddenDr
  if (values.hiddenEva) values.eva = (values.eva ?? 0) - values.hiddenEva
  return statSections([{ name: 'Preset', stats: values }], true, undefined, includeEmpty)
}

function statSections(sources: Details[], includeCombat: boolean, b?: Build, includeEmpty = false): StatGroup[] {
  const groups: StatGroup[] = []
  const covered = new Set<RailKey>(['dp'])
  let rows: StatRow[] = []
  function section(name: string) {
    rows = []
    groups.push({ name, rows })
  }
  function show(name: string, keys: RailKey[], suffix = '') {
    keys.forEach((key) => covered.add(key))
    const parts = contributions(sources, keys)
    const value = Number(parts.reduce((sum, p) => sum + p.value, 0).toFixed(6))
    if (value || includeEmpty) rows.push({ name, value, unit: suffix, parts })
  }
  function stat(key: Stat, name: string = statNames[key], extra: RailKey[] = []) {
    const suffix = key === 'weight' ? 'LT' : unit(key) === 's' ? ' sec' : unit(key)
    show(name, [key, ...extra], suffix)
  }
  function many(keys: Stat[]) {
    for (const key of keys) stat(key)
  }
  if (b) {
    const combat = combatProfile(b.cls, b.spec).type?.toLowerCase()
    const typed = combat === 'melee' || combat === 'ranged' || combat === 'magic' ? combat : undefined
    for (const awake of [false, true]) {
      section(awake ? 'Offense (Awakening)' : 'Offense (Succession)')
      const tag = awake ? 'AAP' : 'AP'
      const base: RailKey[] = [
        'sheet',
        awake ? 'awake' : 'main',
        'ap',
        awake ? 'sheetAAP' : 'sheetAP',
        awake ? 'bracketAAP' : 'bracketAP',
      ]
      if (typed) base.push((typed + 'Ap') as Stat)
      const monster: RailKey[] = [...base, 'monster', awake ? 'monsterAAP' : 'monsterAP']
      show(awake ? 'Total Awakening AP' : 'Total Attack AP', base)
      show('Adventure ' + tag, [...base, 'pvp'])
      show('Monster ' + tag, monster)
      for (const [label, key] of [
        ['Human', 'human'],
        ['Kamasylvian', 'kama'],
        ['Normal', 'animal'],
        ['Demihuman', 'demi'],
        ['Edania', 'edania'],
      ] as const) {
        show(label + ' ' + tag, [...monster, 'species', key])
      }
    }
  }
  section('Offense')
  many(['meleeAp', 'rangedAp', 'magicAp'])
  stat('ap', 'Hidden AP')
  const typedAccuracy: Stat[] = ['meleeAccuracy', 'rangedAccuracy', 'magicAccuracy']
  stat('accuracy', 'All Accuracy', b ? typedAccuracy : [])
  many(typedAccuracy)
  stat('accuracyRate', 'Accuracy Rate')
  stat('nullifyBack')

  section('Defense (Damage Reduction)')
  if (b)
    for (const type of damageTypes)
      show(type + ' Damage Reduction (PvP)', [
        'dr',
        'hiddenDr',
        type === 'Magic' ? 'magicClassDr' : 'classDr',
        defenseKeys[type][0],
      ])
  if (!b) many(['meleeDr', 'rangedDr', 'magicDr'])
  stat('dr', 'Damage Reduction')
  many(['hiddenDr', 'monsterDr'])
  if (b)
    for (const type of damageTypes)
      show(type + ' Monster Damage Reduction', [
        'dr',
        'hiddenDr',
        type === 'Magic' ? 'magicClassDr' : 'classDr',
        'monsterDr',
      ])
  stat('monsterReduction')
  section('Defense (Evasion)')
  show('Evasion', b ? ['eva', 'hiddenEva'] : ['eva'])
  stat('hiddenEva')
  if (b) for (const type of damageTypes) show(type + ' Evasion', ['eva', 'hiddenEva', defenseKeys[type][1]])
  stat('evaRate', 'Evasion Rate')

  section('Bonuses')
  show('Bonus AP', ['bracketAP'])
  show('Bonus AAP', ['bracketAAP'])
  show('Damage Reduction Rate', ['drRate'], '%')
  show('Bonus Extra AP Against Monsters', ['monsterAP'])
  show('Bonus Extra AAP Against Monsters', ['monsterAAP'])
  section('Basic')
  stat('hp', 'Health Points')
  stat('resource', 'MP/WP/SP')
  stat('stamina', 'Stamina')
  stat('bSr', 'Black Spirit Rage')
  stat('rage', 'Black Spirit Recovery')

  section('Resistance')
  stat('resist')
  for (const key of ['resistStun', 'resistGrapple', 'resistDown', 'resistFloat'] as const) {
    stat(key, statNames[key], b ? ['resist', 'classResistance'] : [])
  }
  stat('ignoreResist', 'Ignore All Resistance')
  stat('ignoreStun')
  section('Additional')
  // A preset lists the special multiplier once. The equipped Stats tab
  // also includes it in every applicable damage line.
  const special: RailKey[] = b ? ['special'] : []
  stat('critDmg', 'Critical Hit Damage', special)
  stat('speedAttack', statNames.speedAttack, special)
  stat('back', 'Additional Back Attack Damage', special)
  stat('down', 'Additional Down Attack Damage', special)
  stat('air', 'Additional Air Attack Damage', special)
  stat('counterAttack', statNames.counterAttack, special)
  stat('special', 'All Special Attack Extra Damage')
  show('Special Attack Evasion Rate', ['effect:Special Attack Evasion Rate'], '%')
  const species: RailKey[] = b ? ['species'] : []
  stat('monster')
  stat('species', 'Extra AP Against All Species')
  stat('human', statNames.human, species)
  stat('demi', 'Extra AP Against Demihumans', species)
  stat('kama', 'Extra AP Against Kamasylvian Monsters', species)
  stat('pvp')
  stat('edania', 'Extra AP Against Edania', species)
  stat('animal', statNames.animal, species)
  for (const name of [
    'Max Big Ship Speed',
    'Big Ship BreezySail Speed',
    'Big Ship Auto-BreezySail Speed',
    'Max Big Ship Auto-sail Speed',
  ]) {
    show(name, [`effect:${name}`], '%')
  }
  section('Enhancement')
  stat('attackLevel', 'Attack Speed Level', ['speedLevel'])
  stat('attackSpeed', 'Attack Speed', ['speed'])
  stat('castLevel', 'Casting Speed Level', ['speedLevel'])
  stat('castSpeed', 'Casting Speed', ['speed'])
  stat('moveLevel', 'Movement Level')
  stat('move')
  stat('critLevel', 'Critical Hit Level')
  stat('crit', 'Critical Hit Chance')
  stat('nullifyCrit')
  stat('lucky')
  stat('gather', 'Gathering Level')
  stat('fishing', 'Fishing Level')
  section('Survival')
  stat('hpRegen')
  stat('recovery', 'HP Recovery Per Hit')
  many(['hpOnCrit', 'resourceRegen'])
  stat('mpRecovery', 'MP/WP/SP per hit')
  many(['climateResist', 'karma'])
  section('Combat effects')
  many([
    'targetDr',
    'targetAccuracyFlat',
    'targetEvaFlat',
    'targetEva',
    'targetSpeed',
    'targetAccuracy',
    'targetPvp',
    'targetMove',
    'bleed',
    'smash',
    'airSmash',
  ])
  section('Mastery')
  stat('mastery', 'All Mastery')
  const tools = {
    gatheringMastery: ['Hoe', 'Lumbering Axe', 'Fluid Collector', 'Tanning Knife', 'Butcher Knife', 'Pickaxe'],
    processingMastery: ['Shaking', 'Grinding', 'Heating', 'Filtering', 'Drying', 'Chopping'],
  }
  for (const key of [
    'gatheringMastery',
    'fishingMastery',
    'huntingMastery',
    'cookingMastery',
    'alchemyMastery',
    'processingMastery',
    'trainingMastery',
    'sailingMastery',
  ] as const) {
    stat(key, statNames[key], b ? ['mastery'] : [])
    if (b && (key === 'gatheringMastery' || key === 'processingMastery')) {
      for (const tool of tools[key]) show(tool + ' Mastery', ['mastery', key, `effect:${tool} Mastery`])
    }
  }
  if (b) show('Trading Mastery', ['mastery', 'effect:Trading Mastery'])
  stat('farmingMastery', 'Farming Mastery', b ? ['mastery'] : [])
  stat('barterMastery', 'Bartering Mastery')
  section('Life')
  many(['lifeExp', 'energy', 'energyRecovery', 'combatExp', 'skillExp'])
  show('Gathering Time', ['gatheringTime'], ' sec')
  stat('gatherRate')
  stat('autoFish', 'Auto Fishing Time')
  show('Chance to Catch Big Fish', ['fishRate'])
  show('Chance to Catch Rare Fish', ['rareFish'])
  many(['cookTime', 'alchemyTime', 'processRate', 'harvestTime'])
  show('Horse Capture Rate', ['effect:Horse Capture Rate'], '%')
  many([
    'gatheringExp',
    'huntingExp',
    'cookingExp',
    'alchemyExp',
    'fishingExp',
    'processingExp',
    'trainingExp',
    'mountExp',
  ])
  show('Mount Skill EXP', ['effect:Mount Skill EXP'], '%')
  many(['sailingExp', 'tradingExp', 'farmingExp'])
  stat('barterExp', 'Bartering EXP')
  for (const key of statKeys) {
    if (!covered.has(key) && key.endsWith('Mastery')) stat(key)
  }
  for (const source of sources) {
    for (const key of Object.keys(source.stats) as RailKey[]) {
      if (
        key.startsWith('effect:') &&
        key !== 'effect:Inventory Slots' &&
        key !== 'effect:Durability' &&
        !covered.has(key)
      ) {
        const name = key.slice(7)
        const suffix = Object.hasOwn(specialEffects, name) ? specialEffects[name as keyof typeof specialEffects] : ''
        show(name, [key], suffix)
      }
    }
  }
  section('Other')
  stat('weight')
  stat('sunMoonStars', 'Talent (Sun Moon Stars) All Speed increase')
  stat('delusiveLight', 'Talent (Delusive Light) Movement Speed reduction')
  stat('mistyHaze', 'Talent (Misty Haze) All Evasion Rate DP reduction effect')
  show('Inventory Slots', ['effect:Inventory Slots'])
  stat('underwater')
  stat('jump')
  stat('jumpMeters', 'Jump Height')
  stat('vision')
  show('Durability', ['effect:Durability'])
  many(['durabilityResist', 'deathResist', 'fall', 'drop', 'knowledge', 'rareKnowledge', 'amity'])
  stat('huntingDamage', 'Hunting Damage')
  stat('reload')
  stat('mermaid', "Mermaid's Wish")
  many(['strengthExp', 'healthExp', 'breathExp', 'resistMonsters'])
  if (b) show('Fort Repair Time Reduction', ['fortRepair'])
  // Character adjustments and new catalog effects stay discoverable even
  // before their own section has been added to the reference.
  for (const key of statKeys) if (!covered.has(key)) stat(key)
  const combatOnly = new Set([
    'Offense (Succession)',
    'Offense (Awakening)',
    'Offense',
    'Defense (Damage Reduction)',
    'Defense (Evasion)',
    'Basic',
    'Resistance',
    'Combat effects',
  ])
  return groups.filter((group) => group.rows.length && (includeCombat || !combatOnly.has(group.name)))
}

export function favoriteOrder(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((key): key is string => typeof key === 'string'))] : []
}
export function filterStats(groups: StatGroup[], query: string, favorites: string[]) {
  const needle = query.trim().toLowerCase()
  const visible = groups
    .map((group) => ({
      ...group,
      rows: group.rows.filter((row) => row.name.toLowerCase().includes(needle)),
    }))
    .filter((group) => group.rows.length)
  const lookup = new Map(visible.flatMap((g) => g.rows.map((r) => [statRowKey(r), r] as const)))
  const pinned = favorites.flatMap((name) => lookup.get(name) ?? [])
  return { visible, pinned }
}
