import { z } from 'zod'
import type { Build, Summary } from './build'
import { add, statKeys, type Stat, type Stats } from './stats'
import { utilityListings } from './utilityListings'
import { inGroup } from './vehicles'
import { artifactByKey, artifacts, stoneById, stoneEffects } from './lightstones'
import { lifeSkills, type LifeSkill } from './lifeBuilderItems'
import { builderSources, hasBuilderPair, lifeBuilderFields, lifeEquipment, lifePiece, lifeSkill, slotForUtility, type LifeSource } from './lifeBuilderModel'

export { lifeEquipment, lifeSkill, lifeSkillUrl, type LifeSource } from './lifeBuilderModel'
export { lifeSkills, type LifeSkill } from './lifeBuilderItems'

// Family life gear integration, NA/EU patch 10550 (3 Sep 2026).
export const evergreenOrb = 933601
export const evergreenShard = 821469
export const orbExp = [4, 8, 12, 16, 20, 24, 30, 36, 42, 48, 55, 62, 69, 76, 83, 90] as const
const shards = [1, 1, 1, 1, 1, 1, 6, 6, 6, 6, 20, 20, 20, 20, 20, 20]
export function upgradeShards(from: number | undefined, to: number) {
  return to <= (from ?? -1) ? 0 : shards.slice((from ?? -1) + 1, to + 1).reduce((a, c) => a + c, 0)
}
export const skills = [
  'Gathering',
  'Fishing',
  'Hunting',
  'Cooking',
  'Alchemy',
  'Processing',
  'Training',
  'Barter',
  'Farming',
  'Sailing',
] as const
export type Skill = (typeof skills)[number]
export const skillExtras: Partial<Record<Skill, Stat[]>> = {
  Gathering: ['gather', 'gatherRate'],
  Fishing: ['fishing', 'autoFish', 'fishRate', 'rareFish'],
  Hunting: ['reload'],
  Cooking: ['cookTime'],
  Alchemy: ['alchemyTime'],
  Processing: ['processRate'],
  Training: ['mountExp'],
  Farming: ['harvestTime'],
}
export const allowedArtifacts = (skill: Skill) =>
  artifacts.filter((a) => a.life && ['sethra', 'sethra-exp', 'sethra-' + skill].includes(a.key))
export const lifeStone = (id: number) => id === 766101 || stoneById[id]?.family === 'Flora'
const allowedKey = z.string().refine((v) => !v || !!artifactByKey.get(v)?.life)
const lifePairSchema = z.strictObject({
  artifacts: z.tuple([allowedKey, allowedKey]),
  stones: z.array(z.int().refine((id) => id === 0 || lifeStone(id))).length(4),
})
export type LifePair = z.infer<typeof lifePairSchema>
export const emptyLifePair: LifePair = { artifacts: ['', ''], stones: [0, 0, 0, 0] }
export function copyLifePair(b: Build, skill: Skill): LifePair {
  const allowed = allowedArtifacts(skill)
  return {
    artifacts: b.artifacts.map((k) => (allowed.some((a) => a.key === k) ? k : '')) as LifePair['artifacts'],
    stones: b.stones.map((id) => (lifeStone(id) ? id : 0)),
  }
}
// Convert common EXP and Mastery to the selected category before aggregating
// multiple pairs. Effects outside that category do not carry to other skills.
export function categoryEffects(skill: Skill, stats: Stats) {
  const mastery = (skill.toLowerCase() + 'Mastery') as Stat
  const exp = (skill.toLowerCase() + 'Exp') as Stat
  const result: Stats = {}
  const m = (stats.mastery ?? 0) + (stats[mastery] ?? 0),
    x = (stats.lifeExp ?? 0) + (stats[exp] ?? 0)
  if (m) result[mastery] = m
  if (x) result[exp] = x
  for (const key of skillExtras[skill] ?? []) if (stats[key]) result[key] = stats[key]
  return result
}
export const activeLifeStones = (pair: LifePair) =>
  pair.stones.map((id, i) => (pair.artifacts[Math.floor(i / 2)] ? id : 0))
export function lifePairEffects(skill: Skill, pair: LifePair) {
  return categoryEffects(
    skill,
    add(...pair.artifacts.map((k) => artifactByKey.get(k)?.stats), stoneEffects(activeLifeStones(pair))),
  )
}
export const knotSkills = ['Hunting', 'Farming', 'Alchemy', 'Processing', 'Cooking', 'Training'] as const
export type KnotSkill = (typeof knotSkills)[number]
export const knots: Record<KnotSkill, { name: string; effects: Stats; note: string }> = {
  Hunting: {
    name: 'Bear Necessities Knot',
    effects: { huntingExp: 30 },
    note: 'One extra basic shot for a matchlock. The hat effect does not stack.',
  },
  Farming: { name: 'Agris Knot', effects: { farmingExp: 30, harvestTime: -2 }, note: 'Includes plant breeding.' },
  Alchemy: {
    name: 'Pavilla Knot',
    effects: { alchemyExp: 15, alchemyTime: -2 },
    note: 'Applies while performing alchemy.',
  },
  Processing: {
    name: 'Venecil (Karki) Knot',
    effects: { processRate: 3 },
    note: 'Process from storage. Finished items go to inventory.',
  },
  Cooking: { name: 'Canape Knot', effects: { cookingExp: 15, cookTime: -2 }, note: 'Applies while cooking.' },
  Training: { name: 'Venia Knot', effects: { mountExp: 50 }, note: 'The Venia Riding Hat effect does not stack.' },
}
export const lifeKeys = Object.keys(utilityListings).filter((k) => skills.some((skill) => k.startsWith(skill + '.')))
export const toolLabel: Record<string, string> = {
  Gathering: 'Gathering tool',
  Fishing: 'Fishing chair',
  Hunting: 'Hunting bag',
  Cooking: 'Ladle',
  Alchemy: 'Flask',
  Processing: 'Processing stone',
  Training: 'Riding crop',
  Sailing: 'Sailing log',
}
const tool = z.strictObject({
  id: z.int().positive(),
  level: z.int().min(0).max(20),
  mastery: z.number().min(0).max(5000).optional(),
  exp: z.number().min(0).max(1000).optional(),
  extra: z.partialRecord(z.enum(statKeys), z.number().min(-100000).max(100000)).optional(),
})
export type Tool = z.infer<typeof tool>
export const lifeGearSchema = z.strictObject({
  ...lifeBuilderFields,
  orb: z.int().min(0).max(15).optional(),
  claw: z.boolean(),
  separate: z.boolean().optional(),
  pairs: z
    .partialRecord(z.enum(skills), lifePairSchema)
    .refine((pairs) =>
      skills.every(
        (skill) =>
          !pairs[skill] || pairs[skill]!.artifacts.every((k) => !k || allowedArtifacts(skill).some((a) => a.key === k)),
      ),
    )
    .optional(),
  knots: z
    .array(z.enum(knotSkills))
    .max(knotSkills.length)
    .refine((a) => a.length === new Set(a).size),
  tools: z.partialRecord(z.enum(lifeKeys), tool).refine((items) =>
    Object.entries(items).every(([slot, p]) => {
      const allowed = skillExtras[slot.split('.')[0] as Skill] ?? []
      return !!p && inGroup(p.id, slot) && Object.keys(p.extra ?? {}).every((k) => allowed.includes(k as Stat))
    }),
  ),
})
export type LifeGear = z.infer<typeof lifeGearSchema>
export const emptyLifeGear: LifeGear = { claw: false, knots: [], tools: {} }
export function lifeSources(b: Build, selected: LifeSkill = lifeSkill(b)): LifeSource[] {
  const g = b.lifeGear
  if (!g) return []
  const builder = b.kind === 'life'
  const boosts: LifeSource[] = builder ? builderSources(g, selected) : []
  if (!builder) {
    if (g.orb !== undefined) boosts.push({ group:'Shared', name:'Evergreen Orb', stats: { lifeExp: orbExp[g.orb] } })
    if (g.claw) for (const key of g.knots) boosts.push({ group:key, name:knots[key].name, stats:knots[key].effects })
  }
  if (g.separate && g.pairs)
    for (const skill of skills) {
      const group = skill === 'Barter' ? 'Bartering' : skill
      if (builder && (group !== selected || hasBuilderPair(g, group))) continue
      const pair = g.pairs[skill]
      if (pair) boosts.push({group,name:skill+' artifacts', stats:lifePairEffects(skill, pair)})
    }
  for (const [key, piece] of Object.entries(g.tools)) {
    if (!piece || piece.id === b.gear.chest?.listing) continue
    const category = key.split('.')[0] as Skill
    const group = category === 'Barter' ? 'Bartering' : category
    const slot = slotForUtility(key,piece.id)
    if (builder && (group !== selected || (slot && lifePiece(g, group, slot)))) continue
    const skill = category.toLowerCase()
    const name=utilityListings[key]?.find(([id])=>id===piece.id)?.[1]??key
    boosts.push({group,slot,name,id:piece.id,level:piece.level,stats:{
      [(skill + 'Mastery') as Stat]: piece.mastery ?? 0, [(skill + 'Exp') as Stat]: piece.exp ?? 0, ...piece.extra,
    }})
  }
  return boosts
}
export function lifeBonuses(b: Build): Stats {
  return add(...lifeSources(b).map(source=>source.stats))
}

// The builder displays Bartering's own rank and any specific adjustments,
// but excludes bonuses labeled All Mastery from this one skill.
export function masteryBonus(stats:Stats,skill:string){
  if(skill==='Bartering'||skill==='Barter')return stats.barterMastery??0
  const key=(skill.toLowerCase()+'Mastery') as Stat
  return (stats.mastery??0)+(stats[key]??0)
}

// Keep shared crystal, consumable, rank and character contributions when
// previewing another skill. Only swap the life gear part of the summary.
export function lifeMastery(b:Build,summary:Summary,skill:LifeSkill=lifeSkill(b)) {
  const amount=(stats:Stats)=>masteryBonus(stats,skill)
  let total=(b.life[lifeSkills.indexOf(skill)]??0)+amount(summary.stats)
  if(b.kind==='life' && skill!==lifeSkill(b)){
    total-=amount(summary.sources['Life gear']??{})
    total+=lifeSources(b,skill).reduce((sum,row)=>sum+amount(row.stats),0)
  }
  return total
}
export function lifeScores(b:Build,summary:Summary) {
  const groups=new Set(lifeEquipment(b).map(source=>source.group))
  return lifeSkills.filter(skill=>groups.has(skill))
    .map(skill=>({skill,mastery:lifeMastery(b,summary,skill)}))
    .sort((a,b)=>b.mastery-a.mastery)
}
export function orbPlan(from: number | undefined, target: number, owned: number, unit?: number, buy?: number) {
  const shards = upgradeShards(from, target)
  const needed = Math.max(0, shards - owned)
  const cost = needed === 0 ? 0 : unit && unit > 0 ? needed * unit : undefined
  const gap = cost !== undefined && buy && buy > 0 ? buy - cost : undefined
  return { shards, needed, cost, gap }
}
