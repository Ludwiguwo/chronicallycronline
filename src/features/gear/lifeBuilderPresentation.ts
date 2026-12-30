import { emptySlotUrl } from './itemArtwork'
import { gatheringTools, lifeItemValues, lifeSlots, specialEffects, type LifeEffect, type LifeItem, type LifeSlot } from './lifeBuilderItems'
import { statNames, unit, type Stat, type Stats } from './stats'

const labels:Partial<Record<Stat,string>>={
  rage:'Black Spirit Recovery', dr:'Dmg. Reduc.', eva:'Evasion', hiddenEva:'Hidden Evasion', moveLevel:'Movement Level', lucky:'Luck',
  gather:'Gathering Level', fishing:'Fishing Level', autoFish:'Auto Fishing Time',
  mastery:'All Mastery', fishRate:'Chance to Catch Big Fish', huntingDamage:'Hunting Damage',
  barterExp:'Bartering EXP', mermaid:"Mermaid's Wish",
  hp:'Health Points', resource:'MP/WP/SP', stamina:'Stamina', edania:'Extra AP Against Edania',
  crit:'Critical Hit Chance', critLevel:'Critical Hit Level', back:'Additional Back Attack Damage',
  air:'Additional Air Attack Damage', down:'Additional Down Attack Damage', special:'All Special Attack Extra Damage',
  kama:'Extra AP Against Kamasylvian Monsters', demi:'Extra AP Against Demihumans', ap:'Hidden AP',
}
const mainKeys:LifeEffect[]=['dp','dr','eva','hiddenEva']
export const lifeLabel=(key:LifeEffect):string=>labels[key as Stat]??statNames[key as Stat]??key
function lifeUnit(key:LifeEffect){
  if(Object.hasOwn(specialEffects,key))return specialEffects[key as keyof typeof specialEffects]
  if(key==='jump')return ' Up'
  if(key==='fishRate'||key==='rareFish')return ''
  const suffix=unit(key as Stat)
  return suffix==='s'?' sec':suffix===' LT'?'LT':suffix
}
export function lifeAmount(key:LifeEffect,value:number,signed=true){
  return (signed&&value>0?'+':'')+Number(value.toFixed(2))+lifeUnit(key)
}
export function socketLines(stats:Stats,effects?:Record<string,number>,profile?:LifeItem['profile']){
  const values:Partial<Record<LifeEffect,number>>={...stats,...effects}
  const keys=Object.keys(profile??values) as LifeEffect[]
  return keys.filter(k=>values[k]).map(key=>({
    key,label:key==='dr'?'Damage Reduction':lifeLabel(key),value:values[key]!,amount:lifeAmount(key,values[key]!),
  }))
}
export function lifeDetails(item:LifeItem,level:number){
  const {stats,effects}=lifeItemValues(item,level)
  const main=mainKeys.slice(0,3).filter(k=>stats[k as Stat]).map(key=>({
    key,label:lifeLabel(key),value:(stats[key as Stat]??0)-(key==='eva'?stats.hiddenEva??0:0),
    hidden:key==='eva'?stats.hiddenEva??0:0,
  }))
  return {main,lines:socketLines(stats,effects,item.profile).filter(line=>!mainKeys.includes(line.key))}
}
export function lifeDeltas(item:LifeItem,level:number,preview:number){
  const a=lifeItemValues(item,level),b=lifeItemValues(item,preview)
  const current:Record<string,number>={...a.stats,...a.effects}
  const next:Record<string,number>={...b.stats,...b.effects}
  current.eva=(current.eva??0)-(current.hiddenEva??0)
  next.eva=(next.eva??0)-(next.hiddenEva??0)
  // Unlike the item description, a clothing preview places hidden
  // evasion after the movement, gathering, fishing and weight changes.
  const keys=Object.keys(item.profile) as LifeEffect[]
  if(keys.includes('hiddenEva')){
    keys.splice(keys.indexOf('hiddenEva'),1)
    const position=keys.findLastIndex(key=>['eva','fishing','gather','moveLevel','weight'].includes(key))
    keys.splice(position+1,0,'hiddenEva')
  }
  return keys.flatMap(key=>{
    const delta=Number(((next[key]??0)-(current[key]??0)).toFixed(2))
    if(!delta)return []
    return [{key,label:key==='dr'?'Damage Reduction':lifeLabel(key),delta,amount:lifeAmount(key,delta),
      beneficial:['autoFish','cookTime','alchemyTime','fall'].includes(key)?delta<0:delta>0}]
  })
}
export function lifeType(item:LifeItem){
  const category:Partial<Record<LifeSlot,string>>={artifact1:'Artifact',earring1:'Earring',ring1:'Ring',float:'Floating'}
  return [category[item.slot]??lifeSlots[item.slot],...item.sets].join(' · ')
}
// Use the planner's tooltip categories except for translation keys and
// the mismatched outfit and artifact labels in the public picker.
const previewTypes:Partial<Record<LifeSlot,string>>={
  book:'Tome',float:'Float',sniperrifle:'Rifle',matchlock:'Rifle',fishingchair:'Tool',
  ladle:'Tool',flask:'Tool',huntingbag:'Tool',processingstone:'Tool',sailinglog:'Tool',ridingcrop:'Tool',
}
export const lifePreviewType=(item:LifeItem)=>previewTypes[item.slot]??lifeType(item).split(' · ')[0]

// The reference supplies empty silhouettes for the six gathering tools.
// Other tool cells intentionally have no artwork until the first selection.
const emptySlots:Partial<Record<LifeSlot,string>>={
  armor:'chest',ring1:'ring1',ring2:'ring2',earring1:'ear1',earring2:'ear2',necklace:'necklace',
  belt:'belt',alchemy_stone:'alchemy',book:'book',back:'back',outfit_armor:'outfit_armor',
  artifact1:'artifact1',artifact2:'artifact2',
}
export function lifeEmptyUrl(slot:LifeSlot){
  if(gatheringTools.some(tool=>tool===slot))return '/gear/life/'+slot+'.png'
  const name=emptySlots[slot]
  return name?emptySlotUrl(name):undefined
}
