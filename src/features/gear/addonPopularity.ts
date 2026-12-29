import sample from './catalog/addonPopularity.json'
import type { AddonSkillStyle } from './loadoutSkills'

// The public planner displays both a rounded share and a flame on some rows.
// A negative number preserves that flag without guessing a threshold from
// rounded percentages. Missing counts remain distinct from a displayed zero.
type Sample = [name:string,share:number|null,effects:(number|null)[]|null]
type Snapshot = Record<string,Partial<Record<AddonSkillStyle,Sample[]>>>
export function addonUsage(cls:string,style:AddonSkillStyle,name?:string){
  if(!name || !Object.hasOwn(sample,cls))return
  const row=(sample as unknown as Snapshot)[cls][style]?.find(entry=>entry[0]===name)
  return row ? {share:row[1],effects:row[2]} : undefined
}
