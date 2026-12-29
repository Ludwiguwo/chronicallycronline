import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {existsSync} from 'node:fs'
import 'tsx/esm'
const gear=file=>import('../src/features/gear/'+file+'.ts')
const {blankBuild,calculate,socketedStones,withArtifact}=await gear('build')
const {builderRecipes,builderSockets,builderStoneEffects,findBuilderSet,socketSpecial,socketUrl}=await gear('builderLightstones')
const {orderedArtifacts,stoneById,stoneTier,stoneIconId}=await gear('lightstones')
const {recipePlans}=await gear('stonePlans')
const {socketLines}=await gear('lifeBuilderPresentation')
const {railStats}=await gear('railModel')
const {equipmentRows}=await gear('comparisonRows')
const {screenshotData,screenshotDefaults}=await gear('screenshot')
const {bill,priceRequests,emptyPrices}=await gear('pricing')
const {readDocument,documentFor}=await gear('validation')
const hash=rows=>createHash('sha256').update(JSON.stringify(rows)).digest('hex')
const lines=(s,e)=>socketLines(s,e).map(r=>(r.label+r.amount).replace(/[+:\s]/g,'')).sort()
const equipped=()=>({...blankBuild('Artifacts','test-artifacts'),artifacts:['kabua-h','dehkia-dr']})

// Fingerprints of the 2026-12-29 public picker, normalized for punctuation
// and spacing. Slot order matters. Effect rows are compared by label and value.
test('the combat picker retains the seven sort orders and 85 individual socket effects',()=>{
  for(const key of ['Rarity','AP','All Accuracy','Dmg. Reduc.','Evasion','Arena of Solare','Popularity']){
    const entries=orderedArtifacts(key)
    assert.equal(entries.length,25)
    assert.equal(hash(entries.map(r=>r.name)),key==='Popularity'?
      'dacd8b2329f3a73ac489f7bee1ea55f16862f8977d9555a25ced1261b112fbb0':
      '46fca2cb5a1223fcf4d03e8817184294a89af6ec8bf0a4d728edcf10f5af7f44')
  }
  assert.equal(builderSockets.length,85)
  assert.equal(hash(builderSockets.map(s=>[s.name,lines(s.stats,socketSpecial(s.id))])),
    '7b7c0f9ba647a6c6ceefcd9b91e83e075bd2d9d63774e16f4bf829d68f14bf02')
  for(const stone of builderSockets){
    assert.ok(existsSync(new URL('../public'+socketUrl(stone.id),import.meta.url)),stone.name)
    const b={...equipped(),stones:[stone.id,0,0,0]}
    const data=readDocument(documentFor(b,'build'))
    assert.deepEqual(data.build.stones,b.stones)
    assert.equal(equipmentRows(b).find(r=>r.key==='stone0').id,stoneIconId(stone.id))
    const [image]=screenshotData(b,calculate(b),screenshotDefaults).items.find(r=>r.slot==='artifact1').children
    assert.equal(image.label,stone.name)
    assert.equal(image.id,stoneIconId(stone.id))
  }
})

test('all 83 combat sets reproduce the public bonuses, ordered ingredients and original and amplified totals',()=>{
  const recipes=builderRecipes.filter(s=>!s.life)
  assert.equal(recipes.length,83)
  assert.equal(hash(recipes.map(r=>[r.name,lines(r.stats)])),
    '3da262e236c14a913ab0f0a4dea36e746cbb6c03b30ccf31ef004881225d897e')
  for(const amplified of [false,true]){
    const samples=recipes.map(set=>{
      const ids=set.ids.map(id=>stoneTier(id,amplified))
      assert.equal(findBuilderSet([...ids].reverse()),set)
      const b={...equipped(),stones:[...ids,0].slice(0,4)}
      const effects=builderStoneEffects(ids)
      assert.deepEqual(calculate(b).sources.Lightstones,effects,set.name)
      return [set.name,ids.map(id=>stoneById[id].name),lines(effects)]
    })
    assert.equal(hash(samples),amplified?
      '2b8573120f12773812db9c99509effa402b5143262cd2beda8a5302a6b690df6':
      '31b8c0397e19c9c2b1ce44ef617779a87e2e73be99f97a692176d0cddcdc6931')
    const plans=Array.from(recipePlans(equipped(),amplified))
    const edania=plans.find(p=>p.set.name==='The Wild: Edania')
    assert.ok(edania)
    assert.equal(builderStoneEffects(edania.stones).edania,amplified?36:30)
  }
})

test('planned sockets and active sockets have different effects until both artifacts are worn',()=>{
  const b={...equipped(),stones:[758021,758021,758021,766101]}
  assert.equal(findBuilderSet(b.stones).name,'The Wild: Edania')
  const half=withArtifact(b,1,'')
  assert.deepEqual(socketedStones(half),[758021,758021,0,0])
  assert.equal(calculate(half).sources.Lightstones.edania,10)
  assert.equal(builderStoneEffects(half.stones).edania,30)
  assert.equal(calculate(withArtifact(half,1,'dehkia-eva-h')).sources.Lightstones.edania,30)
  assert.deepEqual(builderStoneEffects([760003,760003,760006,766101]),{monsterDr:20,resist:26})
  assert.deepEqual(builderStoneEffects([758217,764011,0,0]),{attackLevel:1.5,gatheringExp:3})
})

test('Disrupt contributes 1% in Stats and never requests a vendor quote or substitutes an icon ID for a market ID',()=>{
  const b={...equipped(),stones:[-1,762201,0,0]}
  const summary=calculate(b)
  const rows=railStats(b,summary).flatMap(g=>g.rows)
  const evasion=rows.find(row=>row.name==='Special Attack Evasion Rate')
  assert.equal(evasion.value,1)
  assert.equal(evasion.parts[0].name,stoneById[-1].name)
  assert.equal(evasion.parts[0].icon,760004)
  assert.equal(rows.find(r=>r.name==='Health Points').parts.find(p=>p.name===stoneById[762201].name).icon,762205)
  const request=priceRequests([b]).basic.split(',').map(Number)
  assert.ok(request.includes(762201))
  for(const internal of [-1,762205,760004])assert.ok(!request.includes(internal))
  const row=bill(b,{...emptyPrices,prices:{'-1':9,760004:8}}).find(r=>r.key==='stone0')
  assert.equal(row.id,undefined)
  assert.equal(row.price,undefined)
  assert.deepEqual(readDocument(documentFor(b,'artifacts')).build.stones,b.stones)
  for(const id of [-2,-50,760005,999999]){
    const invalid={...b,stones:[id,0,0,0]}
    assert.equal(readDocument(documentFor(invalid,'build')),null)
  }
})
