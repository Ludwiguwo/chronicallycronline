import type { Category } from './equipment'
import type { Stats } from './stats'

// Arena crystals share names and sometimes art with world crystals, but
// have their own effects and per-slot lists. IDs are local to the planner.
export interface ArenaCrystal {key:number; name:string; stats:Stats; file:string}
function crystal(key:number,file:string,name:string,stats:Stats):ArenaCrystal {
  return {key,file,name:'[AoS] '+name,stats}
}
export const arenaCrystals=[
  crystal(1,'00015667_0','HAN Combined Magic Crystal - Hoom',{resist:1,dr:3,eva:5,hp:75,accuracy:2}),
  crystal(2,'00015666_0','HAN Combined Magic Crystal - Macalod',{ap:3,stamina:30,combatExp:3}),
  crystal(3,'00045014_5',"Pilgrim's Crystal: Providence",{hp:250,hpRegen:50}),
  crystal(4,'00045012_5','Magic Crystal of Infinity - Max HP',{hp:750}),
  crystal(5,'00015219_7',"Time Spirit's Crystal - Plunder",{attackSpeed:1.5,crit:6,castSpeed:1.5,ap:3}),
  crystal(6,'00015712_8',"Missing Captain's Crystal - Sail",{move:2.5,stamina:200}),
  crystal(7,'00045012',"Secrua's Wave Crystal",{hp:250,pvp:1}),
  crystal(8,'00045002_1',"Secrua's Flaming Crystal",{special:5}),
  crystal(9,'00015692','Glorious Crystal of Gallantry - Olucas',{accuracy:3,speed:1,human:7,pvp:7}),
  crystal(10,'00015675','Crystal of Sacred Darkness',{ap:3,air:12,back:12,down:12}),
  crystal(11,'00015676','Corrupted Light Crystal',{ap:2,critDmg:11}),
  crystal(12,'00015691','Glorious Crystal of Gallantry - Resolute',{hp:250,accuracy:27,pvp:2}),
]
export const arenaByKey = new Map(arenaCrystals.map(c=>[c.key,c]))
export const arenaIconId=(id:number)=>95_000_000+id
const options:Partial<Record<Category,number[]>>={
  helmet:[1,2,3], chest:[1,2,4],gloves:[1,2,5],shoes:[1,2,6],
  main:[1,2,7,8],awake:[9,1,2,10,11],sub:[1,2,12],
}
export function arenaChoices(type:Category){
  return (options[type]??[]).map(id=>arenaByKey.get(id)!)
}
