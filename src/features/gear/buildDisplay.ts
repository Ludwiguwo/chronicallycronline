import {dpBrackets} from '@/features/enhance/brackets'
import {displayedApBrackets} from './bracketInputs'
import {gearScore,type Build,type Summary} from './build'
import {railStats} from './railModel'

export const species = {
  none:'No Species Damage',
  kama:'Extra AP Against Kamasylvian Monsters',
  demi:'Extra AP Against Demihumans',
  human:'Extra AP Against Humans',
  edania:'Extra AP Against Edania',
}
export type Display = {score:boolean; species:keyof typeof species; adventure:boolean}
export const defaultDisplay:Display={score:true,species:'none',adventure:false}
const labels={none:'Normal',kama:'Kamasylvian',demi:'Demihuman',human:'Human',edania:'Edania'}
export const displayLabel=(mode:Display)=>mode.adventure?'Adventure':labels[mode.species]??labels.none
export function displayScores(build:Build,s:Summary,mode:Display){
  if(mode.score)return [s.ap,s.aap,s.dp,s.score] as const
  const rows=railStats(build,s).flatMap(group=>group.rows)
  const target=displayLabel(mode)
  const attack=(suffix:string)=>rows.find(row=>row.name===target+' '+suffix)?.value??0
  const ap=attack('AP'),aap=attack('AAP')
  const dp=s.dr+(mode.adventure?0:s.stats.monsterDr)
  return [ap,aap,dp,gearScore(build.cls,ap,aap,dp)] as const
}
// At the last threshold the strip switches straight to infinity, even
// on the exact boundary (for example 401 DP). Below the first it stays blank.
export function stripMarker(value:number,defense=false){
  const brackets=defense?dpBrackets:displayedApBrackets
  if(value<brackets[1][0])return null
  for(const [threshold] of brackets){
    if(value<threshold)return threshold-value
    if(value===threshold&&threshold!==brackets.at(-1)?.[0])return 'reached'
  }
  return 'maximum'
}
export function stripGap(value:number,defense=false){
  const mark=stripMarker(value,defense)
  return typeof mark==='number'?mark:0
}

export function defaultBuildName(builds:Build[],id?:string){
  const i=builds.findIndex(build=>build.id===id)
  return 'Build #'+((i<0?builds.length:i)+1)
}
