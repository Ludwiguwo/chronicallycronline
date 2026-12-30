import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import 'tsx/esm'
const gear=file=>import('../src/features/gear/'+file+'.ts')
const {blankBuild,calculate}=await gear('build')
const {stripGap,stripMarker,displayScores,species}=await gear('buildDisplay')
const {railStats,formatStat}=await gear('railModel')
const {railSilver,compactSilver}=await gear('railSilver')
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

const {readDocument,publicDocumentFor}=await gear('validation')
function loadExample(file){
  const doc=JSON.parse(readFileSync(new URL('../docs/examples/'+file+'.json',import.meta.url)))
  const {part,build}=readDocument(doc)
  assert.equal(part,'build')
  assert.deepEqual(publicDocumentFor(build,part),doc)
  return build
}

test('the Ekleta example imports with Dawn 1 active on the second ring and keeps the crystal when locked',()=>{
  const b=loadExample('Ekleta-and-Dawn')
  const {ap,aap,dp,score}=calculate(b)
  assert.deepEqual([ap,aap,dp,score],[73,73,3,76])
  const monster=()=>railStats(b,calculate(b))[0].rows.find(r=>r.name==='Monster AP')
  const active=()=>monster().parts.some(r=>r.name==='HAN Dawn Crystal - All AP')
  assert.equal(monster().value,173)
  assert.equal(active(),true)
  b.gear.ring2={key:'kh-ring',level:0}
  assert.equal(active(),true)
  b.gear.ring2={key:'deb-ring',level:0}
  assert.equal(active(),false)
  assert.equal(b.crystals[17],-4)
  b.gear.ring2={key:'ek-ring',level:0}
  assert.equal(monster().value,173)
  assert.equal(active(),true)
})

test('the Lifeskill example imports shared and Gathering mastery and uses the two actual PEN market grades',()=>{
  const b=loadExample('Gathering-and-Preonne')
  const stats=Object.fromEntries(railStats(b,calculate(b)).flatMap(group=>group.rows.map(r=>[r.name,r.value])))
  assert.equal(stats['All Mastery'],110)
  assert.equal(stats['Gathering Mastery'],510)
  assert.equal(stats['Hoe Mastery'],510)
  assert.equal(stats['Fishing Mastery'],110)
  const variants={'705535:5':50_000_000_000,'705517:20':40_500_000_000}
  const silver=railSilver(b,{region:'EU',prices:{},variants})
  assert.equal(silver.missing,0)
  assert.deepEqual(silver.groups.map(g=>[g.name,compactSilver(g.total)]),[['Shared','50.00 B'],['Gathering','40.50 B']])
  assert.equal(compactSilver(silver.total),'90.50 B')
})

test('a level 75 Warrior matches all 189 displayed lines and seven replacement values with two planned stones',()=>{
  const data=JSON.parse(readFileSync(new URL('../docs/sources/gear-stack-checks.json',import.meta.url))).batches[1]
  const b=loadExample('Sovereign-and-Edana')
  check(b,'sovereignEdana')
  const prices={758221:1_190_000_000,766101:1_960_000_000}
  const quote=variants=>railSilver(b,{region:'EU',prices,variants,manual:data.initial})
  const silver=quote(data.variants)
  assert.equal(silver.missing,0)
  assert.deepEqual(silver.groups.slice(0,2).flatMap(g=>g.items.map(i=>compactSilver(i.total))),data.checks[0][1])
  assert.deepEqual([silver,...silver.groups,silver.planned].map(g=>compactSilver(g.total)),
    ['1.49 T','637.08 B','842.99 B','0','2.38 B','0','3.15 B'])
  // The regional Blackstar feed moved after the guest builder's snapshot.
  // Only the two corresponding Sovereign bases should change, by two copies each.
  const later=quote({...data.variants,'715001:20':19_300_000_000,'735001:20':25_300_000_000})
  assert.deepEqual(later.groups[0].items.map(i=>compactSilver(i.total)),['49.38 B','99.82 B','489.08 B'])
  assert.equal(Math.round(later.total-silver.total),1_200_000_000)
})

test('the score strip indicates exact thresholds and every display mode with three DEC Sovereign weapons',()=>{
  assert.deepEqual([2,202,203,395,400,401,402,452].map(v=>stripMarker(v,true)),
    [null,null,'reached','reached',1,'maximum','maximum','maximum'])
  assert.deepEqual([99,100,122,208,212,415,448].map(v=>stripMarker(v)),[null,'reached',18,1,23,'reached',1])
  const b=blankBuild('Build #2','strip')
  b.blessings={sun:false,moon:true}
  const shoes=equipmentFor('shoes',b.cls).find(g=>equipmentName(g,b.cls)==='Blackstar Shoes')
  b.gear.shoes={key:shoes.key,level:1}
  for(const slot of ['main','awake','sub','helmet','chest','gloves','ring1','ring2','ear1','ear2','belt','necklace']){
    const type=slotType[slot]
    const family=['main','awake','sub'].includes(slot)?'sov':['helmet','chest','gloves'].includes(slot)?'edana':'ek'
    b.gear[slot]={key:family+'-'+type,level:10}
  }
  const summary=calculate(b)
  const mode={score:true,species:'none',adventure:false}
  assert.deepEqual(displayScores(b,summary,mode),[415,415,465,880])
  for(const key of Object.keys(species))
    assert.deepEqual(displayScores(b,summary,{...mode,score:false,species:key}),[1902,1901,679,2580])
  assert.deepEqual(displayScores(b,summary,{...mode,score:false,adventure:true}),[757,756,599,1355])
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

test('all four Nodewar and Siege Caps tables match for 25 artifacts and 58 class and style combinations', async () => {
  const { plannerClassOrder, preferredSpec, characterOptions } = await gear('character')
  const { orderedArtifacts } = await gear('lightstones')
  const { railCaps } = await gear('railCaps')
  const { tables, cases } = JSON.parse(readFileSync(new URL('../docs/sources/gear-war-checks.json', import.meta.url)))
  const readings = {}
  function record(label, build) {
    const summary = calculate(build)
    const displays = tables.map(([mode, tier]) => {
      const { rows, extraPvp, met } = railCaps(build, summary, mode, tier)
      return [
        met + ' / ' + rows.length + ' met', 'Required', 'Yours',
        ...rows.flatMap((row, i) => [
          row.label, ...(row.type ? [row.type] : []),
          formatStat(row.required, row.unit), formatStat(row.yours, row.unit),
          ...(i === 1 ? ['+ Extra AP Against Adventurers', formatStat(extraPvp)] : []),
        ]),
      ]
    })
    readings[label] = digest(displays)
  }
  for (const artifact of [...orderedArtifacts('Rarity'), null]) {
    const b = blankBuild('Build #1', 'artifact')
    b.artifacts[0] = artifact?.key ?? ''
    record('artifact ' + (artifact?.key ?? 'none'), b)
  }
  for (const cls of plannerClassOrder) {
    for (const { value: spec } of characterOptions(cls, preferredSpec(cls))) {
      const b = { ...blankBuild('Build #1', 'passives'), cls, spec, level: 75 }
      b.passives = setRanks(b, [...commonPassives, ...classPassives[cls]], 'max')
      record(cls + ' ' + spec, b)
    }
  }
  assert.equal(tables.length * Object.keys(readings).length, 336)
  assert.deepEqual(readings, cases)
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
