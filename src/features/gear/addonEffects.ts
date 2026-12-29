import { byEffect, effectDuration } from './addons'
import { describe } from './stats'

// In the order displayed by the PC skill picker. The signed value comes
// from the same stat definition that is added to the character.
export const addonEffectKeys = [
  'dr','flatEva','flatAccuracy','critical','speed','move',
  'shred','enemyEva','enemyAccuracy','targetSpeed','targetMove','bleeding',
  'recovery','mp','downSmash','airSmash','back','down','air','critDmg',
] as const
const labels: Partial<Record<typeof addonEffectKeys[number],string>> = {
  dr:'All DP', flatEva:'All Evasion', flatAccuracy:'All Accuracy',
  critical:'Critical Hit Rate',speed:'Attack/Casting Speed',move:'Movement Speed',
  shred:'All DP',enemyEva:'All Evasion',enemyAccuracy:'All Accuracy',
  targetSpeed:'Attack/Casting Speed',targetMove:'Movement Speed',
  back:'Back Attack damage', down:'Down Attack damage',air:'Air Attack damage',critDmg:'Critical Hit Damage',
}
const percent = new Set(['critical','speed','move','targetMove','targetSpeed','back','down','air','critDmg'])
export function effectText(key:string,tier:number) {
  const definition=byEffect.get(key)
  if(!definition)return ''
  const duration=effectDuration(key,tier)
  const value=Object.values(definition.stats)[0]
  if(key==='bleeding') return value+' bleeding damage per 3 sec for '+duration+' sec'
  if(key==='recovery'||key==='mp') return 'Instantly recover '+value+(key==='mp'?' MP/WP/SP':' HP')+' per target'
  if(key==='downSmash'||key==='airSmash')return value+'% chance to '+(key==='downSmash'?'Down':'Air')+' Smash target'
  const label=labels[key as keyof typeof labels]
  if(!label||duration===undefined)return describe(definition.stats)+' · legacy'
  return label+' '+(value>0?'+':'')+value+(percent.has(key)?'%':'')+' for '+duration+' sec'+(value<0?' to target':'')
}
