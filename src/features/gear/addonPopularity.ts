import sample from './catalog/addonPopularity.json'
import type { AddonSkillStyle, AddonSkill } from './loadoutSkills'

// Rounded percentage and flame flag as displayed in the public picker.
// A missing percentage and a displayed zero have different meanings.
type Sample = [name:string,share:number|null,effects:(number|null)[]|null]
type Snapshot = Record<string,Partial<Record<AddonSkillStyle,Sample[]>>>
function samples(cls:string,style:AddonSkillStyle) {
  return Object.hasOwn(sample,cls)?(sample as unknown as Snapshot)[cls][style]??[]:[]
}

export function addonUsage(cls:string,style:AddonSkillStyle,name?:string,variant=0){
  if(!name)return
  const row=samples(cls,style).filter(entry=>entry[0]===name)[variant]
  return row ? {share:row[1],effects:row[2]} : undefined
}

export function hasSkillVariant(cls:string,name:string) {
  return cls==='Witch' && !!addonUsage(cls,'Succession',name,1)
}

// The Witch Succession picker contains four pairs with identical names,
// tiers and art. Their popularity and effect usage differ, and both rows
// can be equipped. Preserve the observed order and distinct selections.
export function addonChoices(cls:string,style:AddonSkillStyle,skills:readonly AddonSkill[]){
  const catalog=new Map(skills.map(skill=>[skill[0],skill]))
  const seen=new Set<string>()
  const rows=samples(cls,style).flatMap(([name,share])=>{
    const skill=catalog.get(name)
    if(!skill)return []
    const variant=seen.has(name)?1 as const:undefined
    seen.add(name)
    return [{name,tier:skill[1],variant,share}]
  })
  for(const [name,tier] of skills)if(!seen.has(name))rows.push({name,tier,variant:undefined,share:null})
  return rows
}
