import { z } from 'zod'
import type { Build } from './build'
import { gearItemUrl } from './itemArtwork'
import type { KnotSkill, LifeGear } from './lifeGear'
import { combinations, type Combination } from './combinations'
import { stones, type Lightstone } from './lightstones'
import { add, type Stats } from './stats'
import {
  gatheringTools, isLifeFit, isSharedSlot, lifeCatalog, lifeItemByKey, lifeItemUrl, lifeItemValues,
  lifeOptions, lifeOrb, lifeSkills, lifeSlots, lifeTools, sharedSlots,
  type LifeItem, type LifeSet, type LifeSkill, type LifeSlot,
} from './lifeBuilderItems'

const skillIcons = ['gath','fish','hunt','cook','alch','proc','trai','trad','farm','sail','bart']
export const lifeSkill = (b:Build):LifeSkill => b.lifeGear?.skill ?? 'Gathering'
export const lifeSkillUrl = (skill:LifeSkill) => '/gear/mastery/mast'+skillIcons[lifeSkills.indexOf(skill)]+'.png'
export const skillSlots = (skill:LifeSkill):LifeSlot[] => [
  'armor','artifact1','artifact2','back','outfit_armor',...(lifeOptions('knot',skill).length?['knot' as const]:[]),
  ...lifeTools[skill],
]
export type LifeSource = {
  name:string
  stats:Stats
  effects?:Record<string,number>
  icon?:number
  image?:string
  slot?:string
  group:LifeSkill|'Shared'
  id?:number
  level?:number
  mark?:string
  grade?:number
}

export const setRates:Record<LifeSet,number>={Manos:5,Preonne:5,Geranoa:3.5,Loggia:2}
const roman=['','I','II','III','IV','V','VI','VII','VIII','IX','X']
const stageNames=['','PRI','DUO','TRI','TET','PEN','HEX','SEP','OCT','NOV','DEC']
export function lifeMark(item:LifeItem,level:number,button=false){
  if(!level)return button?'0':''
  if(item.max===20&&level>15)return roman[level-15]
  if(item.max===5||item.max===10)return roman[level]
  return (button?'':'+')+level
}
export function lifeTitle(item:LifeItem,level:number){
  const mark=lifeMark(item,level)
  if(!mark)return item.name
  return (mark.startsWith('+')?mark:stageNames[roman.indexOf(mark)])+' '+item.name
}

// Disrupt is present in the socket picker but has no market listing. Keep
// its key local to Life Builder so it can't affect the shared stone catalog.
export const disruptId=-1
const disrupt:Lightstone={id:disruptId,base:disruptId,name:'Lightstone of Earth: Disrupt',short:'Disrupt',family:'Earth',stats:{},amplified:false}
// Values shown in the gear builder differ from some Adventurer's Guide
// values used by the standalone artifact planner. Keep both data sets intact.
function lifeSocket(stone:Lightstone):Lightstone{
  if(stone.id>=764011&&stone.id<=764021)return {...stone,stats:{[Object.keys(stone.stats)[0]]:3}}
  if(stone.base===758017)return {...stone,stats:{attackLevel:stone.amplified?1.5:1}}
  return stone
}
export const lifeSockets = [...stones.map(lifeSocket),disrupt].sort((a,b)=>(b===disrupt?760005:b.id)-(a===disrupt?760005:a.id))
const socketIndex=new Map(lifeSockets.map(stone=>[stone.id,stone]))
export const socketItem=(id:number)=>socketIndex.get(id)
// The skill builder uses the same amplified Wind artwork for all seven.
const socketArt=(s:Lightstone)=>s===disrupt?760004:s.amplified&&s.family==='Wind'?762205:s.id
export function socketUrl(id:number){
  const stone=socketItem(id)
  return stone?gearItemUrl(socketArt(stone)):undefined
}
export const socketSpecial=(id:number)=>id===disruptId?{'Special Attack Evasion Rate':1}:undefined
export function socketSource(id:number, index:number, group:LifeSkill):LifeSource|undefined{
  const s=socketItem(id)
  if(!s)return undefined
  return {name:s.name,stats:s.stats,group,image:socketUrl(id),id:id>0?id:undefined,level:0,
    icon:socketArt(s),slot:'lightstone'+(index+1),grade:3,
    effects:socketSpecial(id)}
}

const setAdjustments:Record<string,Stats>={
  'Blink of an Eye':{huntingExp:10},
  'Fundamentals of Cooking':{cookingMastery:25},
  'A Fragment of a Star':{alchemyMastery:25},
  'Clang! Clang!':{processingMastery:25},
  "Ocean's Embrace":{mermaid:3},
}
export const builderRecipes:Combination[]=combinations.map(recipe=>{
  if(recipe.name==='Choice & Focus: Gathering')return {...recipe,ids:[764011,764011,764001,766101]}
  const name=recipe.name==='A Fragment of a Star, a Spoonful of the Moon'?'A Fragment of a Star':recipe.name
  const patch=setAdjustments[name]
  return patch?{...recipe,name,stats:{...recipe.stats,...patch}}:recipe
})
const signature=(ids:number[])=>ids.map(id=>socketItem(id)?.base).filter(Boolean).sort().join(',')
const recipeIndex=new Map(builderRecipes.map(recipe=>[signature(recipe.ids),recipe]))
export function findBuilderSet(ids:number[]):Combination|undefined{
  const match=recipeIndex.get(signature(ids))
  if(match||ids.filter(Boolean).length!==4)return match
  // A three-piece recipe also works with a fourth, unrelated lightstone.
  for(let i=0;i<4;i++){
    const three=recipeIndex.get(signature(ids.toSpliced(i,1)))
    if(three)return three
  }
}
export function builderStoneEffects(ids:number[]){
  return add(...ids.map(id=>socketItem(id)?.stats),findBuilderSet(ids)?.stats)
}

const slotKeys=Object.keys(lifeSlots) as LifeSlot[]
const lifePieceSchema=z.strictObject({key:z.string().max(100),level:z.int().min(0).max(20)})
export type LifePiece=z.infer<typeof lifePieceSchema>
type Pieces=Partial<Record<LifeSlot,LifePiece>>
const pieces=z.partialRecord(z.enum(slotKeys),lifePieceSchema)
function fits(rows:Pieces,skill:LifeSkill,shared:boolean) {
  return Object.entries(rows).every(([key,piece])=>{
    const slot=key as LifeSlot
    const item=piece && lifeItemByKey.get(piece.key)
    return !!item && slot!=='knot' && slot!=='orb' && shared===isSharedSlot(slot) &&
      isLifeFit(item,slot,skill) && piece.level<=item.max
  })
}
const loadoutSchema=z.strictObject({
  pieces:pieces.optional(),
  stones:z.array(z.int().refine(id=>id===0||!!socketItem(id))).length(4).optional(),
})
export const lifeBuilderFields={
  skill:z.enum(lifeSkills).optional(),
  shared:pieces.refine(rows=>fits(rows,'Gathering',true),'Unknown shared life item or invalid stage.').optional(),
  loadouts:z.partialRecord(z.enum(lifeSkills),loadoutSchema)
    .refine(rows=>Object.entries(rows).every(([skill,row])=>!!row&&fits(row.pieces??{},skill as LifeSkill,false)),
      'Life equipment does not fit this skill, slot or stage.').optional(),
}

export const lifeStones=(g:LifeGear,skill:LifeSkill)=>g.loadouts?.[skill]?.stones??[0,0,0,0]
export function lifePiece(g:LifeGear,skill:LifeSkill,slot:LifeSlot):LifePiece|undefined{
  if(slot==='orb')return g.orb===undefined?undefined:{key:lifeOrb.key,level:g.orb}
  if(slot==='knot'){
    const knot=g.claw&&g.knots.includes(skill as KnotSkill)?lifeOptions('knot',skill)[0]:undefined
    return knot?{key:knot.key,level:0}:undefined
  }
  return (isSharedSlot(slot)?g.shared:g.loadouts?.[skill]?.pieces)?.[slot]
}

export function equipLife(g:LifeGear,skill:LifeSkill,slot:LifeSlot,item?:LifeItem,level?:number):LifeGear{
  if(item&&!isLifeFit(item,slot,skill))return g
  const stage=item?Math.min(item.max,level??lifePiece(g,skill,slot)?.level??0):0
  if(!Number.isInteger(stage)||stage<0)return g
  if(slot==='orb')return {...g,orb:item?stage:undefined}
  if(slot==='knot'){
    const knots=g.knots.filter(v=>v!==skill)
    if(item)knots.push(skill as KnotSkill)
    return {...g,claw:item?true:g.claw,knots}
  }
  const loadout=g.loadouts?.[skill]
  const shared=isSharedSlot(slot)
  const next:Pieces={...(shared?g.shared:loadout?.pieces)}
  if(item)next[slot]={key:item.key,level:stage}
  else delete next[slot]
  if(shared)return {...g,shared:next}
  return {...g,loadouts:{...g.loadouts,[skill]:{...loadout,pieces:next}}}
}

export function setLifeSockets(g:LifeGear,skill:LifeSkill,ids:number[]):LifeGear{
  if(ids.length!==4||!ids.every(id=>id===0||!!socketItem(id)))return g
  return {...g,loadouts:{...g.loadouts,[skill]:{...g.loadouts?.[skill],stones:[...ids]}}}
}

export const isArtifactSlot=(slot:LifeSlot)=>slot==='artifact1'||slot==='artifact2'
export const hasBuilderPair=(g:LifeGear,skill:LifeSkill)=>
  !!(g.loadouts?.[skill]?.pieces?.artifact1||g.loadouts?.[skill]?.pieces?.artifact2)
export function activeBuilderStones(g:LifeGear,skill:LifeSkill){
  return lifeStones(g,skill).map((id,i)=>lifePiece(g,skill,i<2?'artifact1':'artifact2')?id:0)
}

export function copyLifeSlot(source:LifeGear,target:LifeGear,skill:LifeSkill,slot:LifeSlot):LifeGear{
  const p=lifePiece(source,skill,slot)
  if(!p)return target
  const g=equipLife(target,skill,slot,lifeItemByKey.get(p.key),p.level)
  if(!isArtifactSlot(slot))return g
  const offset=slot==='artifact1'?0:2
  return setLifeSockets(g,skill,lifeStones(g,skill).toSpliced(offset,2,...lifeStones(source,skill).slice(offset,offset+2)))
}

export function lifeSets(g:LifeGear){
  const counts=new Map<LifeSet,number>()
  for(const piece of Object.values(g.shared??{})){
    const item=piece&&lifeItemByKey.get(piece.key)
    for(const family of item?.sets??[])counts.set(family,(counts.get(family)??0)+1)
  }
  return [...counts].map(([family,count])=>({family,count,rate:setRates[family]}))
}

function equipped(g:LifeGear,skill:LifeSkill,slot:LifeSlot):LifeSource|undefined{
  const p=lifePiece(g,skill,slot)
  const item=p&&lifeItemByKey.get(p.key)
  if(!item||!p)return undefined
  return {
    slot,name:item.name,grade:item.grade,mark:lifeMark(item,p.level),
    group:isSharedSlot(slot)?'Shared':skill,id:item.id,level:p.level,
    icon:typeof item.art==='number'?item.art:undefined,image:lifeItemUrl(item),...lifeItemValues(item,p.level),
  }
}

function equipmentFor(g:LifeGear,skill:LifeSkill,slots:readonly LifeSlot[]){
  const rows:LifeSource[]=[]
  for(const slot of slots){
    const row=equipped(g,skill,slot)
    if(row)rows.push(row)
  }
  return rows
}

export function skillEquipment(g:LifeGear,skill:LifeSkill){
  const rows=equipmentFor(g,skill,skillSlots(skill))
  activeBuilderStones(g,skill).forEach((id,index)=>{
    const source=socketSource(id,index,skill)
    if(source)rows.push(source)
  })
  return rows
}
export const sharedEquipment=(g:LifeGear)=>equipmentFor(g,'Gathering',sharedSlots)

// Price every equipped group, even when a different skill is selected.
export function lifeEquipment(b:Build):LifeSource[]{
  const g=b.lifeGear
  return !g?[]:[...sharedEquipment(g),...lifeSkills.flatMap(skill=>skillEquipment(g,skill))]
}

export function builderSources(g:LifeGear,skill:LifeSkill):LifeSource[]{
  const active=skillEquipment(g,skill)
  // The six gathering tools are alternatives. Their proficiency is specific
  // to a tool, but only one drop-rate increase applies at a time.
  let hasTool=false
  for(const row of active){
    if(!gatheringTools.some(slot=>slot===row.slot))continue
    if(hasTool)delete row.stats.gatherRate
    hasTool=true
  }
  const result=[...sharedEquipment(g),...active]
  for(const {family,count,rate} of lifeSets(g)){
    for(let n=2;n<=count;n+=2)result.push({group:'Shared',name:family+' '+n+'-Set',stats:{lifeExp:rate}})
  }
  const set=findBuilderSet(activeBuilderStones(g,skill))
  if(set)result.push({group:skill,name:set.name,stats:set.stats})
  return result
}

// The utility also accepts consumable Magic tools, which are absent from
// the builder catalog but still occupy the corresponding gathering slot.
const magicTools:Record<number,LifeSlot>={
  16829:'lumberingaxe',16830:'fluidcollector',16831:'butcherknife',16832:'pickaxe',16833:'hoe',16834:'tanningknife',
}
export function slotForUtility(key:string,id:number):LifeSlot|undefined {
  const part=key.split('.')[1]
  if(part==='clothes')return 'armor'
  if(part==='float')return 'float'
  if(part==='rod')return id===16154||id===16155?'hapoon':'fishingrod'
  return magicTools[id]??lifeCatalog.find(item=>item.id===id)?.slot
}
