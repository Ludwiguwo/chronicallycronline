import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import 'tsx/esm'
const gear=file=>import('../src/features/gear/'+file+'.ts')
const {blankBuild,calculate}=await gear('build')
const {stripGap}=await gear('buildDisplay')
const {railStats,formatStat}=await gear('railModel')
const {compareSources}=await gear('comparisonSources')
const {setRanks,guildPassives,classPassives,commonPassives}=await gear('characterPassives')
const {journalPages,selectJournalPages}=await gear('characterJournals')
const {equipmentFor,equipmentName,slotType}=await gear('equipment')
const {selectedPiece}=await gear('equipmentSelection')
const {builderRecipes}=await gear('builderLightstones')
const {stoneTier}=await gear('lightstones')

// Public guest observations. Each fingerprint covers the complete visible
// sequence of headings, stat names and formatted values in the Stats panel.
const checks=JSON.parse(readFileSync(new URL('../docs/sources/gear-rail-checks.json',import.meta.url)))
const digest=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
function check(b,name){
  const summary=calculate(b)
  const {ap,aap,dp,score}=summary
  const lines=railStats(b,summary).flatMap(group=>[
    group.name.toUpperCase(),...group.rows.flatMap(row=>[row.name,formatStat(row.value,row.unit)])
  ])
  const {strip,count,hash}=checks[name]
  if(strip){
    const show=(v,defense=false)=>v+' '+(stripGap(v,defense)?'+'+stripGap(v,defense):'')
    assert.equal('AP '+show(ap)+' AAP '+show(aap)+' DP '+show(dp,true)+' SCORE '+score,strip,name)
  }
  assert.equal(lines.length,count,name+' line count')
  assert.equal(digest(lines),hash,name+' Stats panel')
}
function warrior(verify=()=>{}){
  const b=blankBuild('Build #3','sequence')
  verify(b,'blank')
  b.journal=selectJournalPages([],journalPages,true)
  verify(b,'journals')
  b.passives=setRanks(b,[...commonPassives,...guildPassives,...classPassives.Warrior],'max')
  b.fame=900000
  verify(b,'passives')
  b.level=62
  b.fitnessOn=true
  b.fitness=[35,46,50]
  verify(b,'fitness')
  b.blessings={sun:true,moon:true}
  verify(b,'blessings')
  function item(slot,name,level=0){
    const type=slotType[slot]??slot
    const option=equipmentFor(type,b.cls).find(row=>equipmentName(row,b.cls)===name)
    assert.ok(option,name)
    const piece={...selectedPiece(option,b.cls),level}
    if(slotType[slot])b.gear[slot]=piece
    else b.extras={...b.extras,[slot]:piece}
  }
  item('main','Sovereign Longsword',3)
  item('awake','Blackstar Greatsword',5)
  item('sub','Roaring Magical Shield')
  verify(b,'weapons')
  item('helmet','Edana - Heavensmite',5)
  item('chest','Edana - Abyssveil',4)
  item('gloves','Edana - Oathgrip',6)
  item('shoes','Edana - Furystride',6)
  verify(b,'armor')
  item('necklace','Dawnbound Kharazad Necklace',10)
  item('belt','Duskborne Ekleta Belt',5)
  item('ring1','Sunstarved Kharazad Ring',9)
  item('ring2','Kharazad Ring',5)
  item('ear1','Moonhushed Apeiron Earring',5)
  item('ear2','Kharazad Earring',10)
  verify(b,'accessories')
  item('alchemy',"Shining Vell's Heart")
  verify(b,'alchemy')
  item('book',"PEN (V) Undying Crow's Insignia")
  item('outfit_armor','Premium Outfit Box')
  verify(b,'extras')
  b.artifacts=['kabua','marsh']
  verify(b,'artifacts')
  return b
}
test('a guest Warrior retains each score, bracket gap, source order and stat unit through endgame gear',()=>{
  const b=warrior(check)
  const rows=railStats(b,calculate(b)).flatMap(group=>group.rows)
  const slots=rows.find(row=>row.name==='Inventory Slots')
  assert.equal(slots.value,4)
  assert.equal(slots.parts.reduce((n,part)=>n+part.value,0),4)
  assert.ok(slots.parts.every(part=>part.name.startsWith('Igor Bartali')))
  const takeoff={...b,stones:[758018,758018,762006,762006]}
  check(takeoff,'takeoff')
  check({...b,stones:[758221,758221,758221,766101]},'edania')
  const jumps=compareSources(takeoff,b).rows.filter(row=>row.name==='Jump Height')
  assert.deepEqual(jumps.map(r=>[r.suffix,r.left,r.right,r.delta]),[[' Up',50,0,50],['m',0.5,0.5,0]])
})
test('equipped lightstone sets reproduce the visible Stats panel on the same Warrior',()=>{
  const b=warrior()
  assert.equal(builderRecipes.length,165)
  for(const combo of builderRecipes){
    const stones=combo.ids.map(id=>stoneTier(id,!combo.life))
    while(stones.length<4)stones.push(0)
    check({...b,stones},combo.name)
  }
})

test('all 58 available class and style combinations match their public passives and level 75 Stats panels',async()=>{
  const {plannerClassOrder,preferredSpec,characterOptions}=await gear('character')
  const {learnedRank}=await gear('characterPassives')
  const data=JSON.parse(readFileSync(new URL('../docs/sources/gear-passives-checks.json',import.meta.url)))
  const verified=[]
  for(const cls of plannerClassOrder){
    for(const {value:spec} of characterOptions(cls,preferredSpec(cls))){
      const key=cls+' '+spec
      const [rankCount,rankHash,lineCount,lineHash]=data[key]
      const b={...blankBuild('Build #1','ranks'),cls,spec,level:75}
      const skills=[...commonPassives,...classPassives[cls]]
      b.passives=setRanks(b,skills,'max')
      const ranks=skills.map(sk=>[sk.key,sk.name,learnedRank(b,sk)+' / '+sk.ranks.length])
      assert.equal(ranks.length,rankCount,key)
      assert.equal(digest(ranks),rankHash,key+' names, icons and eligible ranks')
      const lines=railStats(b,calculate(b)).flatMap(group=>[
        group.name.toUpperCase(),...group.rows.flatMap(row=>[row.name,formatStat(row.value,row.unit)])
      ])
      assert.equal(lines.length,lineCount,key)
      assert.equal(digest(lines),lineHash,key+' Stats')
      verified.push(key)
    }
  }
  assert.equal(verified.length,58)
  assert.deepEqual(verified.sort(),Object.keys(data).sort())
})

test('all 2,400 class and level combinations match the guest planner’s base stats and class artwork', async () => {
  const { plannerClassOrder, preferredSpec } = await gear('character')
  const { classes } = await import('../src/lib/classes.ts')
  const data = JSON.parse(readFileSync(new URL('../docs/sources/gear-level-checks.json', import.meta.url)))
  assert.equal(plannerClassOrder.length, 32)
  assert.deepEqual(Object.keys(data).sort(), [...plannerClassOrder].sort())
  const labels = [
    'Health Points', 'MP/WP/SP', 'Weight Limit', 'Hidden AP', 'All Accuracy', 'Stamina',
    'Melee Damage Reduction (PvP)', 'Magic Damage Reduction (PvP)', 'Evasion',
  ]
  for (const cls of plannerClassOrder) {
    const base = { ...blankBuild('Build #1', 'levels'), cls, spec: preferredSpec(cls) }
    const readings = Array.from({ length: 75 }, (_, i) => {
      const b = { ...base, level: i + 1 }
      const stats = new Map(railStats(b, calculate(b)).flatMap(group => group.rows.map(row => [row.name, row.value])))
      return ['class_icon_' + classes[cls] + '.svg', ...labels.map(k => stats.get(k) ?? null)]
    })
    assert.equal(digest(readings), data[cls], cls + ' levels 1 to 75')
  }
})
