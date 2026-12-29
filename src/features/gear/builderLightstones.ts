import { gearItemUrl } from './itemArtwork'
import { combinations, type Combination } from './combinations'
import { disrupt, disruptId, stones, stoneIconId, type Lightstone } from './lightstones'
import { add, type Stats } from './stats'

// Values shown in the gear builder differ from some Adventurer's Guide
// values used by the standalone artifact planner. Keep both data sets intact.
function builderSocket(stone:Lightstone):Lightstone{
  if(stone.id>=764011&&stone.id<=764021)return {...stone,stats:{[Object.keys(stone.stats)[0]]:3}}
  if(stone.base===758017)return {...stone,stats:{attackLevel:stone.amplified?1.5:1}}
  return stone
}
export const builderSockets = [...stones.map(builderSocket),disrupt].sort((a,b)=>(b===disrupt?760005:b.id)-(a===disrupt?760005:a.id))
const socketIndex=new Map(builderSockets.map(stone=>[stone.id,stone]))
export const socketItem=(id:number)=>socketIndex.get(id)
export function socketUrl(id:number){
  const stone=socketItem(id)
  return stone?gearItemUrl(stoneIconId(stone.id)):undefined
}
export const socketSpecial=(id:number)=>id===disruptId?{'Special Attack Evasion Rate':1}:undefined
// Guest builder bonuses and ordered ingredients differ from the
// stand-alone guide for a handful of recipes.
const setAdjustments:Record<string,Stats>={
  'Training: Humans':{human:3},
  'Blink of an Eye':{huntingExp:10},
  'Fundamentals of Cooking':{cookingMastery:25},
  'A Fragment of a Star':{alchemyMastery:25},
  'Clang! Clang!':{processingMastery:25},
  "Ocean's Embrace":{mermaid:3},
}
export const builderRecipes:Combination[]=combinations.map(recipe=>{
  if(recipe.name==='Boulder')return {...recipe,stats:{monsterDr:10,resist:25}}
  if(recipe.name==='Veteran')return {...recipe,ids:[760007,762001,760002,760001]}
  if(recipe.name==='Choice & Focus: Gathering')return {...recipe,ids:[764011,764011,764001,766101]}
  const name=recipe.name==='A Fragment of a Star, a Spoonful of the Moon'?'A Fragment of a Star':recipe.name
  const patch=setAdjustments[name]
  return patch?{...recipe,name,stats:{...recipe.stats,...patch}}:recipe
})
const edania:Combination={name:'The Wild: Edania',life:false,ids:[758021,758021,758021,766101],stats:{edania:15}}
builderRecipes.splice(builderRecipes.findIndex(r=>r.name==='The Wild: Kamasylvia')+1,0,edania)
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

