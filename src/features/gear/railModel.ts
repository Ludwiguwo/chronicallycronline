import type { Build, Summary } from './build'
import { combatProfile, trades } from './character'
import { specialEffects } from './lifeBuilderItems'
import { magicDrAdjustment } from './railBase'
import { damageTypes, defenseKeys, weaponTotals } from './railCaps'
import { railSources, type StatSource } from './railSources'
import { statKeys, statNames, unit, type Stat, type Stats } from './stats'

export type Contribution = Pick<StatSource, 'name' | 'icon' | 'image'> & { value: number; count: number }
export type StatRow = { name: string; value: number; unit: string; parts: Contribution[] }
export type StatGroup = { name: string; rows: StatRow[] }
// The outfit and lightstone rows have the same title but different units.
// Preserve existing favorite keys for all other stats.
export function statRowKey(row:StatRow){
  return row.name===statNames.jump && row.unit==='m' ? statNames.jumpMeters : row.name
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
  | 'sheetAP'
  | 'sheetAAP'
  | `effect:${string}`
type Details = Pick<StatSource, 'name' | 'icon' | 'image'> & { stats: Partial<Record<RailKey, number>> }

export function formatStat(n: number, suffix = '') {
  return String(Number(n.toFixed(2))) + suffix
}

// These keys split the shared totals for presentation. For example, an
// item's DR already includes hidden DR. Show both parts without adding it
// twice. Class DR appears in the three typed totals, not the equipment row.
function breakdown(b: Build, summary: Summary, fractional: boolean) {
  const sources: Details[] = []
  for (const source of railSources(b, summary)) {
    if (source.derivedSource === 'Combat type') continue
    const { name, icon, image } = source
    const row: Details = { name, icon, image, stats: { ...source.stats } }
    const s = row.stats
    // The Stats tooltip floors each weapon separately, even if the two
    // half-points carry into the next bracket on the character sheet.
    if (source.derivedSource === 'Equipment') {
      for (const key of ['main', 'awake', 'sheet'] as const) {
        const n = s[key]
        if (n !== undefined && !fractional) s[key] = Math.floor(n)
      }
      if (source.awakeningOffset && s.awake) s.awake += source.awakeningOffset
    }
    for (const [label, value] of Object.entries(source.effects ?? {})) {
      if (label === 'Gathering Time') s.gatheringTime = -Math.abs(value)
      else s[`effect:${label}`] = value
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
    sources.push(row)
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
    { name: 'Base Gathering Time', stats: { gatheringTime: 3 } },
  )
  const gatheringTime = sources.reduce((sum, row) => sum + (row.stats.gatheringTime ?? 0), 0)
  if (gatheringTime < 1) sources.push({ name: 'Minimum gathering time', stats: { gatheringTime: 1 - gatheringTime } })
  for (const [index, trade] of trades.entries()) {
    const key = trade.toLowerCase() + 'Mastery'
    if (b.life[index] && trade === 'Trading')
      sources.push({ name: 'Trading Level', stats: { 'effect:Trading Mastery': b.life[index] } })
    else if (b.life[index] && Object.hasOwn(statNames, key))
      sources.push({ name: trade + ' Level', stats: { [key]: b.life[index] } })
  }
  return sources
}

function contributions(sources: Details[], keys: RailKey[]) {
  const parts = new Map<string, Contribution>()
  for (const { stats, ...source } of sources) {
    for (const key of keys) {
      const value = stats[key]
      if (!value) continue
      const part = parts.get(source.name)
      if (part) {
        part.count++
        part.value += value
      } else parts.set(source.name, { ...source, value, count: 1 })
    }
  }
  return [...parts.values()]
}

export function railStats(b: Build, summary: Summary, fractional=false,includeCombat=b.kind!=='life'): StatGroup[] {
  return statSections(breakdown(b,summary,fractional),includeCombat,b)
}

// The preset editor summarizes only the selected items. Share the Stats
// labels, units and presentation order without adding class or bracket AP.
export function presetStatGroups(stats:Stats, includeEmpty=false):StatGroup[] {
  const values = {...stats}
  if(values.hiddenDr)values.dr=(values.dr??0)-values.hiddenDr
  if(values.hiddenEva)values.eva=(values.eva??0)-values.hiddenEva
  return statSections([{name:'Preset',stats:values}],true,undefined,includeEmpty)
}

function statSections(sources: Details[],includeCombat:boolean,b?:Build,includeEmpty=false):StatGroup[] {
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
  if(b){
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
      ['Normal', null],
      ['Demihuman', 'demi'],
      ['Edania', 'edania'],
    ] as const) {
      const keys: RailKey[] = [...monster, 'species']
      if (key) keys.push(key)
      show(label + ' ' + tag, keys)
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
  if (b) for (const type of damageTypes)
    show(type + ' Damage Reduction (PvP)', [
      'dr',
      'hiddenDr',
      type === 'Magic' ? 'magicClassDr' : 'classDr',
      defenseKeys[type][0],
    ])
  if (!b) many(['meleeDr', 'rangedDr', 'magicDr'])
  stat('dr', 'Damage Reduction')
  many(['hiddenDr', 'monsterDr'])
  if (b) for (const type of damageTypes)
    show(type + ' Monster Damage Reduction', [
      'dr',
      'hiddenDr',
      type === 'Magic' ? 'magicClassDr' : 'classDr',
      'monsterDr',
    ])
  stat('monsterReduction')
  section('Defense (Evasion)')
  show('Evasion', b?['eva', 'hiddenEva']:['eva'])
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
    stat(key, statNames[key], b?['resist', 'classResistance']:[])
  }
  stat('ignoreResist', 'Ignore All Resistance')
  stat('ignoreStun')
  section('Additional')
  // A preset lists the special multiplier once. The equipped Stats tab
  // also includes it in every applicable damage line.
  const special: RailKey[] = b ? ['special'] : []
  stat('critDmg', 'Critical Hit Damage', special)
  if (b) show('Additional Speed Attack Damage', special, '%')
  stat('back', 'Additional Back Attack Damage', special)
  stat('down', 'Additional Down Attack Damage', special)
  stat('air', 'Additional Air Attack Damage', special)
  if (b) show('Additional Counter Attack Damage', special, '%')
  stat('special', 'All Special Attack Extra Damage')
  show('Special Attack Evasion Rate', ['effect:Special Attack Evasion Rate'], '%')
  many(['monster', 'human'])
  stat('demi', 'Extra AP Against Demihumans')
  stat('kama', 'Extra AP Against Kamasylvian Monsters')
  stat('pvp')
  stat('edania', 'Extra AP Against Edania')
  many(['animal', 'species'])
  for (const name of [
    'Big Ship BreezySail Speed',
    'Max Big Ship Speed',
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
    'delusiveLight',
    'sunMoonStars',
    'mistyHaze',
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
    stat(key, statNames[key], b?['mastery']:[])
    if (b && (key === 'gatheringMastery' || key === 'processingMastery')) {
      for (const tool of tools[key]) show(tool + ' Mastery', ['mastery', key, `effect:${tool} Mastery`])
    }
  }
  if(b)show('Trading Mastery', ['mastery', 'effect:Trading Mastery'])
  stat('farmingMastery', 'Farming Mastery', b?['mastery']:[])
  stat('barterMastery')
  section('Life')
  many(['lifeExp', 'energy', 'energyRecovery', 'combatExp', 'skillExp'])
  show('Gathering Time', ['gatheringTime'], ' sec')
  stat('gatherRate')
  stat('autoFish', 'Auto Fishing Time')
  show('Chance to Catch Big Fish', ['fishRate'])
  show('Chance to Catch Rare Fish', ['rareFish'])
  many([
    'huntingDamage',
    'cookTime',
    'alchemyTime',
    'processRate',
    'harvestTime',
  ])
  many(['gatheringExp','fishingExp','huntingExp','cookingExp','alchemyExp','processingExp','trainingExp','mountExp','tradingExp','farmingExp','sailingExp'])
  stat('barterExp', 'Bartering EXP')
  show('Horse Capture Rate', ['effect:Horse Capture Rate'], '%')
  show('Mount Skill EXP', ['effect:Mount Skill EXP'], '%')
  for (const key of statKeys) {
    if (!covered.has(key) && key.endsWith('Mastery')) stat(key)
  }
  for (const source of sources) {
    for (const key of Object.keys(source.stats) as RailKey[]) {
      if (key.startsWith('effect:') && key !== 'effect:Inventory Slots' && !covered.has(key)) {
        const name = key.slice(7)
        const suffix = Object.hasOwn(specialEffects, name) ? specialEffects[name as keyof typeof specialEffects] : ''
        show(name, [key], suffix)
      }
    }
  }
  section('Other')
  stat('weight')
  show('Inventory Slots', ['effect:Inventory Slots'])
  stat('underwater')
  stat('jump')
  stat('jumpMeters', 'Jump Height')
  many(['vision', 'durabilityResist', 'deathResist', 'fall', 'drop', 'knowledge', 'rareKnowledge', 'amity'])
  stat('reload')
  stat('mermaid', "Mermaid's Wish")
  many(['strengthExp', 'breathExp', 'healthExp', 'resistMonsters'])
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
