import {apBrackets,dpBrackets} from '@/features/enhance/brackets'
import {type Build,type Summary} from './build'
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
  return [ap,aap,dp,Math.floor((ap+aap)/2)+dp] as const
}
// The strip shows the remaining gap only between two published thresholds.
export function atBracket(value:number,defense=false){
  return value>0&&(defense?dpBrackets:apBrackets).some(([min])=>min===value)
}
export function stripGap(value:number,defense=false){
  const brackets=defense?dpBrackets:apBrackets
  if(value<brackets[1][0]||brackets.some(([min])=>min===value))return 0
  const next=brackets.find(([min])=>min>value)
  return next?next[0]-value:0
}

export function defaultBuildName(builds:Build[],id?:string){
  const i=builds.findIndex(build=>build.id===id)
  return 'Build #'+((i<0?builds.length:i)+1)
}
