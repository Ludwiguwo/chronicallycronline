import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const gear = name => import('../src/features/gear/'+name+'.ts')
const { blankBuild }=await gear('build')
const { gearGrade,levelChoices,marketId,pieceByKey, equipment }=await gear('equipment')
const { equipLife }=await gear('lifeBuilderModel')
const { lifeItemByKey }=await gear('lifeBuilderItems')
const { emptyLifeGear }=await gear('lifeGear')
const { includeVariants }=await gear('pricing')
const { railSilver,railRequests,compactSilver }=await gear('railSilver')
const { listedLadder }=await gear('marketEnhancement')
const { buildCosts }=await gear('comparisonRows')
const { screenshotSilver }=await gear('screenshot')
const { stackPath, stackPurchaseCosts }=await import('../src/features/enhance/stack.ts')
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url)))
const data=read('docs/sources/gear-silver-checks.json')
const blank=()=>blankBuild('Build #1','id')

function pricesAt(id,{listed,cron,memory,ranges}){
  const book={prices:{...data.prices,[id]:listed[0]},variants:{},manual:{cron,...(memory===undefined?{}:{memory})}}
  const bounds=new Map(ranges)
  includeVariants(book,Object.entries(listed).map(([stage,basePrice])=>({
    id,sid:+stage,minEnhance:+stage,maxEnhance:bounds.get(+stage)??+stage,basePrice
  })))
  return book
}

function verify(b,book,expected,key,level){
  const result=railSilver(b,book)
  const rows=result.groups.flatMap(group=>group.items).filter(item=>!item.empty)
  assert.equal(rows.length,1,key)
  assert.equal(result.missing,0,key)
  const row=rows[0]
  assert.equal(row.badge[0]+compactSilver(row.total).replaceAll(' ',''),expected,key+' · stage '+level)
  assert.equal(result.total,row.total)
  return row
}

test('the 422 guest combat prices and methods include grouped listings, earlier purchases and custom Crons',()=>{
  let checked=0
  for(const sample of data.combat){
    const {key,slot,readings}=sample,b=blank()
    const item=pieceByKey.get(key)
    const book=pricesAt(marketId(item,b.cls),sample)
    const levels=levelChoices(item,b.cls)
    assert.equal(levels.length,readings.length)
    for(const [index,level] of levels.entries()){
      b.gear={[slot]:{key,level}}
      verify(b,book,readings[index],key,level)
      checked++
    }
  }
  assert.equal(checked,422)
})

test('all 236 guest life quotes include fixed gem chances, alternative armor recipes and shared accessories',()=>{
  let checked=0
  for(const sample of data.life){
    const {key,slot,readings}=sample,b=blank()
    b.kind='life'
    const item=lifeItemByKey.get(key)
    const book=pricesAt(item.id,sample)
    assert.equal(item.max+1,readings.length)
    for(const [level,expected] of readings.entries()){
      b.lifeGear=equipLife({...emptyLifeGear,skill:'Fishing'},'Fishing',slot,item,level)
      const row=verify(b,book,expected,key,level)
      assert.equal(buildCosts(b,book,true).total.value,row.total)
      assert.equal(screenshotSilver(b,book),row.total.toLocaleString('en-US'))
      checked++
    }
  }
  assert.equal(checked,236)
})

test('the Apeiron earring routes from a TET purchase once, and the same value reaches compare and PNG',()=>{
  const b=blank(),sample=data.combat.find(x=>x.key==='ap-ear')
  b.gear.ear1={key:sample.key,level:5,cup:820977}
  const book=pricesAt(11898,sample)
  book.prices[820977]=3940000000
  const requests=railRequests(b)
  assert.ok(requests.basic.split(',').includes('11898'))
  assert.ok(requests.basic.split(',').includes('820977'))
  const row=railSilver(b,book).groups.flatMap(g=>g.items).find(r=>r.key==='ear1')
  assert.equal(row.badge,'RFM')
  assert.equal(row.baseLines[0].detail,'TET Apeiron Earring')
  assert.equal(row.baseLines[0].value,223e9)
  assert.equal(row.baseLines[1].listed,305e9)
  assert.equal(row.baseLines[1].stacks.length,1)
  assert.equal(compactSilver(row.total),'308.19 B')
  const estimate=buildCosts(b,book,true)
  assert.equal(estimate.total.value,row.total)
  assert.equal(estimate.rows.find(o=>o.key==='ear1').source,'Enhancement estimate')
  assert.equal(screenshotSilver(b,book),row.total.toLocaleString('en-US'))
  assert.equal(buildCosts(b,book,false).total.value,305e9+3940000000)
  b.gear.ear1.price=0
  assert.equal(railSilver(b,book).total,3940000000)
  assert.equal(buildCosts(b,book,true).total.value,3940000000)
  assert.equal(screenshotSilver(b,book),'3,940,000,000')
})

test('direct price still wins on ties and missing materials never make an incomplete route cheaper',()=>{
  const b=blank()
  b.gear.main={key:'bs-main',level:-15}
  const book={prices:{715001:20},variants:{'715001:1':40}}
  const row=()=>railSilver(b,book).groups[0].items[0]
  assert.equal(row().badge,'MKT')
  book.prices[16004]=20
  assert.equal(row().badge,'MKT')
  book.prices[16004]=19
  assert.equal(row().badge,'ENH')
  assert.equal(row().total,39)
  book.manual={concentrated:0}
  assert.equal(row().total,20)
  delete book.prices[715001]
  assert.equal(row().badge,'MKT')
  assert.equal(row().total,40)
})

test('each of the 79 accessory tables names the exact market item and has all five charges',()=>{
  const table=Object.entries(read('src/features/gear/catalog/accessoryCrons.json'))
  assert.equal(table.length,79)
  for(const [id,[name,crons]] of table){
    const g=equipment.find(g=>marketId(g,'Warrior')===+id)
    assert.equal(g.name,name)
    assert.equal(crons.length,5)
    const ladder=listedLadder(g,{key:g.key,level:5},'Warrior')
    assert.deepEqual(ladder.steps.map(s=>s.cron),crons)
    assert.equal(ladder.steps[0].base,gearGrade(g,'Warrior')===2?30:25)
  }
  // The guest simulator has no Deboreka Ring recipe.
  assert.equal(listedLadder(pieceByKey.get('deb-ring'),{key:'deb-ring',level:5},'Warrior'),undefined)
})

test('all starting stack prices agree with the exact stack planner even with partial and free quotes',()=>{
  const example={black:129,despair:56000,primordial:38900,origin:1080000,faint:540000,refined:2160000,resplendent:1620000}
  for(const prices of [example,{}, {...example,dim:0,despair:0,origin:0},{primordial:20,dim:4,origin:50,refined:15}]){
    const actual=stackPurchaseCosts(prices)
    assert.equal(actual.length,351)
    for(const [level,cost] of actual.entries())assert.equal(cost,stackPath(0,level,prices,true)?.cost??Infinity,'Stack '+level)
  }
})
