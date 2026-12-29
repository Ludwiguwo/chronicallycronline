import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import 'tsx/esm'

const gear = name => import('../src/features/gear/'+name+'.ts')
const {classNames}=await import('../src/lib/classes.ts')
const {templateBuild,withClass,calculate}=await gear('build')
const {preferredSpec,characterOptions,plannerClassOrder}=await gear('character')
const {planProgression,projectedAttack,progressionMarkers,progressionProgress}=await gear('progression')
const {priceRoute,progressionRequests}=await gear('progressionCosts')
const {emptyPrices}=await gear('pricing')
const {compactSilver}=await gear('railSilver')
const {gearItemUrl}=await gear('itemArtwork')
const {pieceIcon,equipment}=await gear('equipment')
const {readLibrary}=await gear('validation')
const blank=()=>templateBuild('empty','main')
const valid=b=>readLibrary({active:b.id,builds:[b]})
const rows = [
  [38,45,340.5,417,0],[55,63,365.5,430,1],[64,74,375.5,436,1],
  [76,86,380.5,446,2],[81,91,385.5,458,3],[106,116,395.5,475,5],
  [113,123,400.5,480,5],[122,132,405.5,485,6],[142,154,420.5,506,9],
]
// Fingerprints of [AP gain, DP gain, after] from the three blank Warrior
// tables in the guest preview. A row reordering or a lost half point matters.
const order={
  Awakening:'099f53190f743d7e762d36affbdf6446690ae94a2d9d5595638ecc82dad3b1a0',
  Succession:'2a673e5d5314026ba8e6b8edfe6b4703c5090b0729d47f6090aba06852d83ea0',
  Both:'14dd28b765615505e7a638ed3484ab57d0a001b81dbb1590f937d6e0bf1ea60e',
}
// Controlled EU price fixture with the material inputs shown by Silver
// and the observed armor resale spreads. Never used for live estimates.
const book={
  prices:{4918:4920000,4998:2000000,8411:56000000,8421:11.2e9,8432:5.6e9,9771:4.56e9,16001:129000,44195:2720000,
    45332:15.4e9,45503:3.21e9,65319:1.08e9,719897:8.2e9,719898:8.45e9,719899:9.66e9,719900:8.85e9,
    721003:885000,767102:540e6,767337:2.16e9,767346:1.62e9,820934:38900000,820979:68e6,821421:515e6,821422:515e6,821423:515e6,821424:515e6},
  variants:{'11653:5':52.5e9,'11882:5':70e9,'12094:5':72.5e9,'12276:5':58.5e9,'719897:1':9.75e9,'719897:3':18.8e9,'719897:4':75e9,
    '719898:3':16e9,'719898:4':70.5e9,'719899:3':19e9,'719899:4':82.5e9,'719900:1':9.85e9,'719900:3':19.4e9,'719900:4':79e9},
}
for(const mode of Object.keys(order)){
  test(mode+' matches all nine public goals and each intermediate Warrior total',()=>{
    const b=blank()
    const original=structuredClone(b)
    const s=calculate(b)
    const price=priceRoute(mode,book,'expected')
    for(const [tier,[single,dual,ap,dp,count]] of rows.entries()){
      const plan=planProgression(b,mode,tier,true,false,step=>price(step).cost)
      const n=mode==='Both'?dual:single
      assert.equal(plan.steps.length,n)
      assert.equal(projectedAttack(s,plan.summary,mode),ap)
      assert.equal(plan.summary.dp,dp)
      assert.equal(progressionMarkers(s,plan.steps,mode).flat().length,count)
      assert.equal(plan.reached,tier===8)
      if(tier===8){
        const values=plan.steps.map(step=>{
          const {ap,aap,dp}=step.delta
          const gain=mode==='Both'?Math.max(ap,aap):mode==='Succession'?ap:aap
          return [gain,dp,projectedAttack(s,step.summary,mode)+' · '+step.summary.dp]
        })
        assert.equal(createHash('sha256').update(JSON.stringify(values)).digest('hex'),order[mode])
        for(const [i,step] of plan.steps.entries()){
          assert.equal(step.before,i?plan.steps[i-1].build:b)
          assert.ok(valid(step.build))
          assert.ok(Number.isFinite(price(step).cost))
        }
      }
    }
    const full=planProgression(b,mode,0,true,true)
    assert.equal(full.reached,true)
    assert.deepEqual(b,original)
    assert.equal(planProgression(b,mode,0,false).steps.length,0)
    assert.deepEqual(full.build.journal,[])
  })
}

test('prices distinguish rewards, outright purchases, reform materials, net sales, expected attempts and unknown amounts',()=>{
  const plan=planProgression(blank(),'Awakening',8)
  const prices=plan.steps.map(priceRoute('Awakening',book,'expected'))
  const cost=n=>compactSilver(prices[n-1].cost)
  assert.deepEqual([13,15,17,18,19,20,24,25,26,39,41,52,71].map(cost),
    ['149.2 M','412.8 M','8.86 B','10.84 B','3.21 B','10.56 B','4.56 B','11.20 B','5.60 B','52.50 B','72.9 M','32.20 B','13.18 B'])
  assert.deepEqual(prices[23].ingredients,[9771])
  assert.equal(prices[40].variant,'exchange')
  assert.equal(prices[64].cost,0)
  assert.equal(prices[65].cost,0)
  assert.equal(prices[16].cost,16e9-.845*8.45e9)
  assert.equal(priceRoute('Awakening',book,'expected',false,0)(plan.steps[16]).cost,16e9)
  const empty=plan.steps.map(priceRoute('Awakening',emptyPrices,'expected'))
  assert.ok(empty.slice(0,12).every(p=>p.cost===0))
  assert.equal(empty[12].cost,undefined)
  assert.equal(empty[16].cost,undefined)
  assert.equal(empty[18].cost,undefined)
  assert.equal(empty[64].cost,0)
  const requests=progressionRequests(plan.steps)
  for(const id of [9771,8421,8432,45332,44195,8411,820934,821421,821424])assert.ok(requests.basic.includes(id),String(id))
  for(const id of [11653,11882,12094,12276,719897])assert.ok(requests.variants.includes(id),String(id))
  for(const price of prices)for(const id of price.ingredients??[])assert.ok(existsSync('public'+gearItemUrl(id)),String(id))
})

test('the first bracket reorders independent steps for equipped gear, preserving sparse slots and the original build',()=>{
  const b=blank()
  b.gear.main={key:'sov-main',level:3,reforges:[2,12],reforgeSlots:[1,4],price:15}
  const old=structuredClone(b)
  const price=priceRoute('Succession',book,'expected')
  const p=planProgression(b,'Succession',0,true,false,row=>price(row).cost)
  assert.equal(p.steps.length,34)
  assert.equal(p.steps[14].from.level,3)
  assert.equal(p.steps[14].slot,'main')
  assert.equal(price(p.steps[14]).source,'Inverted Heart of Garmoth')
  assert.equal(p.steps[15].slot,'alchemy')
  assert.deepEqual(p.build.gear.main.reforgeSlots,[1,4])
  assert.deepEqual(p.build.gear.main.reforges,[2,12])
  assert.equal(p.build.gear.main.price,undefined)
  assert.equal(projectedAttack(calculate(b),p.summary,'Succession'),340)
  assert.ok(valid(p.build))
  assert.deepEqual(b,old)
  const top={...b,gear:{main:{key:'sov-main',level:10}}}
  assert.equal(progressionProgress(top,'Succession')[0].met,1)
  assert.ok(!planProgression(top,'Succession',0).steps.some(row=>row.slot==='main'))
  const own={...b,gear:{main:{key:'custom',level:0,name:'My gear',custom:{main:98}}}}
  assert.deepEqual(planProgression(own,'Both',8).build.gear.main,own.gear.main)
})

test('the route accounts for existing superior equipment, real goals reached early and alternative defenses',()=>{
  const b=blank()
  const item=equipment.find(g=>g.type==='helmet'&&g.sockets&&g.name.includes('[AoS] Resolute Helmet - Damage Reduction'))
  b.gear={main:{key:'sov-main',level:10},chest:{key:'edana-chest',level:10},ring1:{key:'ek-ring',level:10},helmet:{key:item.key,level:0,solare:[0,1]}}
  const saved=structuredClone(b)
  const price=priceRoute('Awakening',book,'expected')
  const plan=planProgression(b,'Awakening',0,true,false,row=>price(row).cost)
  assert.deepEqual([plan.steps.length,plan.summary.aap,plan.summary.dp,plan.reached],[31,350,429,true])
  assert.deepEqual(plan.steps.slice(10,14).map(r=>r.slot),['helmet','shoes','sub','awake'])
  for(const slot of ['main','chest','ring1'])assert.deepEqual(plan.build.gear[slot],b.gear[slot])
  assert.deepEqual(b,saved)
  assert.equal(progressionProgress(b,'Awakening')[0].percent,15)
  assert.equal(progressionProgress(b,'Both')[0].percent,21)
  const eva=blank()
  eva.gear.gloves={key:'dahn-eva',level:1}
  assert.equal(planProgression(eva,'Both',0).build.gear.gloves.key,'dahn-eva')
})

test('every selectable class has a valid route and local icons for its actual weapons and character style',()=>{
  assert.deepEqual([...plannerClassOrder].sort(),[...classNames].sort())
  for(const cls of classNames){
    const from=withClass(blank(),cls)
    const fixed=['Shai','Archer','Scholar','Wukong','Deadeye','Seraph'].includes(cls)
    assert.equal(characterOptions(cls,from.spec).length,fixed?1:2)
    assert.equal(preferredSpec(cls),['Archer','Scholar','Wukong'].includes(cls)?'Awakening':'Succession')
    assert.equal(from.spec,cls==='Warrior'?'Awakening':preferredSpec(cls))
    const p=planProgression(from,cls==='Shai'?'Succession':'Both',8)
    assert.ok(valid(p.build),cls)
    assert.ok(p.reached,cls)
    for(const {to} of p.steps)assert.ok(existsSync('public'+gearItemUrl(pieceIcon(to,cls))),cls+' '+to.key)
  }
})
