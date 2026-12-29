import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import 'tsx/esm'

const gear = name => import('../src/features/gear/' + name + '.ts')
const { blankBuild, calculate } = await gear('build')
const { readLibrary, documentFor, readDocument } = await gear('validation')
const { statKeys } = await gear('stats')
const { trades } = await gear('character')
const { combinations } = await gear('combinations')
const {
  lifeCatalog, lifeItemByKey, lifeItemUrl, lifeItemValues, lifeOptions, lifeOrb, lifeSlots, lifeTools, sharedSlots,
  specialEffects, gatheringTools, khanVariants,
} = await gear('lifeBuilderItems')
const {
  activeBuilderStones, builderRecipes, builderStoneEffects, findBuilderSet, copyLifeSlot, disruptId, equipLife, lifeMark, lifePiece, lifeSets, lifeSockets, lifeStones,
  lifeTitle, setLifeSockets, skillSlots, socketUrl,
} = await gear('lifeBuilderModel')
const { lifeDeltas, lifeDetails, lifeEmptyUrl } = await gear('lifeBuilderPresentation')
const {
  emptyLifeGear, lifeBonuses, lifeEquipment, lifeGearSchema, lifeMastery, lifeScores, lifeSkill, lifeSkills, lifeSkillUrl,
  lifeSources, knotSkills, orbExp,
} = await gear('lifeGear')
const decode = data => JSON.parse(JSON.stringify(data))
const build = (g=emptyLifeGear,skill='Gathering')=>({...blankBuild('Life skills','test'),kind:'life',lifeGear:{...g,skill}})
function put(g,skill,slot,name,stage){
  const item=lifeOptions(slot,skill).find(it=>it.name===name)
  assert.ok(item,skill+' '+slot+' offers '+name)
  return equipLife(g,skill,slot,item,stage)
}
const manos=lifeOptions('armor','Gathering')[0]
const silver=lifeOptions('armor','Gathering')[1]
const ring=lifeOptions('ring1','Gathering')[0]
const hand=combinations.find(row=>row.name==='Hand of Manos').ids

test('all eleven skills and their slot menus preserve order, duplicate positions and unavailable choices',()=>{
  assert.deepEqual(lifeSkills,trades.map(name=>name==='Barter'?'Bartering':name))
  assert.equal(lifeSkill(blankBuild('Empty','id')),'Gathering')
  assert.deepEqual(lifeSkills.map(skill=>lifeOptions('armor',skill).length),[6,7,4,5,5,5,6,3,2,7,0])
  assert.deepEqual(lifeSkills.map(skill=>lifeTools[skill].length),[6,4,3,1,1,1,1,0,0,1,0])
  assert.equal(lifeOptions('hapoon','Fishing').length,0)
  assert.deepEqual(lifeOptions('ring2','Training'),lifeOptions('ring1','Gathering'))
  assert.deepEqual(lifeOptions('earring2','Hunting'),lifeOptions('earring1','Fishing'))
  assert.deepEqual(lifeOptions('artifact2','Alchemy'),lifeOptions('artifact1','Sailing'))
  assert.equal(lifeOptions('artifact2','Bartering').length,25)
  assert.deepEqual(lifeSkills.filter(skill=>skillSlots(skill).includes('knot')).sort(),[...knotSkills].sort())
  assert.equal(lifeOptions('armor','Gathering','ev')[0],silver)
  assert.equal(lifeOptions('alchemy_stone','Gathering','sorting')[0].name,"Khan's Heart: Life")
  assert.equal(lifeOptions('alchemy_stone','Gathering')[0].name,"Shining Khan's Heart: Life")
  assert.deepEqual(khanVariants.map(it=>it.profile.weight),[70,90,105,120])
})

test('all 235 choices and 1,850 item stages produce valid local loadouts and finite, labeled tooltip values',()=>{
  assert.equal(lifeCatalog.length,235)
  assert.equal(lifeItemByKey.size,lifeCatalog.length)
  let stages=0
  for(const item of lifeCatalog){
    const skill=item.skill??'Gathering'
    assert.ok([...sharedSlots,...skillSlots(skill)].includes(item.slot))
    assert.ok(lifeOptions(item.slot,skill).includes(item))
    assert.ok([0,5,10,15,20].includes(item.max))
    for(const [key,curve] of Object.entries(item.profile)){
      assert.ok(statKeys.includes(key)||Object.hasOwn(specialEffects,key),key)
      if(Array.isArray(curve)){
        assert.equal(curve.length,item.max+1,item.key+' '+key)
        assert.ok(curve.every(Number.isFinite))
      }else assert.ok(Number.isFinite(curve))
    }
    for(let n=0;n<=item.max;n++){
      stages++
      const g=equipLife(emptyLifeGear,skill,item.slot,item,n)
      assert.ok(lifeGearSchema.safeParse(g).success,item.key+' at '+n)
      assert.deepEqual(lifePiece(g,skill,item.slot),{key:item.key,level:n})
      const {main,lines}=lifeDetails(item,n)
      for(const row of [...main,...lines]){
        assert.ok(row.label)
        assert.ok(Number.isFinite(row.value))
        assert.ok(!row.amount?.includes('undefined'))
      }
      assert.equal(lifeEquipment(build(g,skill)).length,1)
    }
  }
  assert.equal(stages,1850)
  assert.deepEqual(emptyLifeGear,{claw:false,knots:[],tools:{}})
})

test('equipment, all 85 socket choices, skills and supplied empty slots resolve to local image files',()=>{
  assert.equal(lifeSockets.length,85)
  assert.equal(new Set(lifeSockets.map(s=>s.id)).size,85)
  const paths=new Set([
    ...lifeCatalog.map(lifeItemUrl),
    ...lifeSockets.map(s=>socketUrl(s.id)),
    ...lifeSkills.map(lifeSkillUrl),
    ...Object.keys(lifeSlots).map(lifeEmptyUrl).filter(Boolean),
  ])
  for(const path of paths){
    assert.match(path,/^\/gear\/(items|life|mastery|slots)\/[\w-]+\.(webp|png)$/)
    const bytes=readFileSync(new URL('../public'+path,import.meta.url))
    if(path.endsWith('.webp'))assert.equal(bytes.toString('ascii',8,12),'WEBP',path)
    else assert.equal(bytes.toString('hex',0,8),'89504e470d0a1a0a',path)
  }
  const lifeFiles=readdirSync(new URL('../public/gear/life/',import.meta.url))
  for(const file of lifeFiles)assert.ok(paths.has('/gear/life/'+file),file+' is used')
  assert.equal(lifeItemUrl(manos),'/gear/life/705010_1.webp')
  assert.equal(lifeItemUrl(lifeOptions('armor','Training')[0]),'/gear/life/705015_1.webp')
  assert.equal(socketUrl(762201),socketUrl(762205))
  assert.equal(socketUrl(disruptId),socketUrl(760004))
  assert.equal(lifeEmptyUrl('fishingchair'),undefined)
})

test('market identifiers correspond to exact regional names, independent of artwork keys',()=>{
  const snapshot=JSON.parse(gunzipSync(readFileSync(new URL('../server/market/snapshots/EU.json.gz',import.meta.url))))
  const index=new Map(snapshot.items.map(row=>[row.id,row.name]))
  const tradable=lifeCatalog.filter(item=>item.id)
  assert.equal(tradable.length,109)
  for(const item of tradable)assert.equal(index.get(item.id),item.name)
  assert.equal(manos.id,705517)
  assert.equal(silver.id,undefined)
  const rod=lifeOptions('fishingrod','Fishing').find(v=>v.name==='Triple-Float Fishing Rod')
  assert.equal(rod.id,16153)
  assert.equal(rod.art,16152)
})

test('stage changes clamp on replacement and compare visible and hidden evasion independently',()=>{
  const g=equipLife(emptyLifeGear,'Gathering','armor',manos,20)
  const replacement=equipLife(g,'Gathering','armor',silver)
  assert.equal(lifePiece(g,'Gathering','armor').level,20)
  assert.equal(lifePiece(replacement,'Gathering','armor').level,5)
  assert.equal(lifePiece(equipLife(replacement,'Gathering','armor',manos),'Gathering','armor').level,5)
  assert.equal(lifeMark(manos,15),'+15')
  assert.equal(lifeMark(manos,16),'I')
  assert.equal(lifeMark(manos,20),'V')
  assert.equal(lifeMark(silver,5),'V')
  assert.equal(lifeMark(lifeOrb,15),'+15')
  assert.equal(lifeTitle(ring,10),'DEC Preonne Ring')
  assert.equal(lifeTitle(manos,20),"PEN Manos Gatherer's Clothes")
  assert.deepEqual(lifeItemValues(manos,20).stats,{dp:279,dr:167,eva:112,moveLevel:3,gatheringExp:40,gatheringMastery:400})
  assert.deepEqual(lifeDetails(silver,5).main.at(-1),{key:'eva',label:'Evasion',value:11,hidden:33})
  assert.deepEqual(lifeDeltas(silver,0,5).filter(line=>line.key.toLowerCase().includes('eva')).map(r=>r.delta),[5,15])
  assert.deepEqual(lifeDeltas(silver,3,3),[])
  const rod=lifeOptions('fishingrod','Fishing').find(v=>v.name==='Balenos Fishing Rod')
  const auto=lifeDeltas(rod,0,10).find(v=>v.key==='autoFish')
  assert.equal(auto.amount,'-15%')
  assert.equal(auto.beneficial,true)
  assert.equal(equipLife(g,'Fishing','armor',manos),g)
  assert.equal(equipLife(g,'Gathering','armor',manos,-1),g)
  assert.equal(equipLife(g,'Gathering','armor',manos,2.4),g)
})

test('shared accessories grant independent family set effects and no skill badges on their own',()=>{
  let g=equipLife(emptyLifeGear,'Gathering','ring1',ring)
  g=equipLife(g,'Fishing','ring2',ring)
  assert.deepEqual(lifeBonuses(build(g)),{mastery:130,lifeExp:26})
  assert.deepEqual(lifeSets(g),[{family:'Manos',count:2,rate:5},{family:'Preonne',count:2,rate:5}])
  assert.deepEqual(lifeScores(build(g),calculate(build(g))),[])
  for(const slot of ['earring1','earring2','necklace','belt'])g=equipLife(g,'Sailing',slot,lifeOptions(slot,'Sailing')[0])
  assert.deepEqual(lifeBonuses(build(g,'Trading')),{mastery:410,lifeExp:78,weight:140})
  assert.equal(lifeSources(build(g)).filter(source=>source.name.includes('-Set')).length,6)
  assert.ok(lifeEquipment(build(g)).every(row=>row.group==='Shared'))
  assert.equal(lifeEquipment(build(g)).length,6)
  const mixed=put(g,'Fishing','ring1','Floramos Ring')
  assert.deepEqual(lifeSets(mixed).map(s=>s.count),[6,5])
  for(const [family,rate] of [['Loggia',2],['Geranoa',3.5],['Manos',5]]){
    const left=put(emptyLifeGear,'Fishing','ring1',family+' Ring')
    const pair=put(left,'Cooking','ring2',family+' Ring')
    assert.deepEqual(lifeSets(pair),[{family,count:2,rate}])
    assert.equal(lifeSources(build(pair)).at(-1).stats.lifeExp,rate)
  }
})

test('active stats, all-skill silver groups and per-skill mastery projections agree across a skill switch',()=>{
  let g=equipLife(emptyLifeGear,'Gathering','ring1',ring,1)
  g=equipLife(g,'Sailing','ring2',ring)
  g=equipLife(g,'Gathering','armor',manos,20)
  g=put(g,'Sailing','armor',"Manos Sailor's Clothes",20)
  g=put(g,'Sailing','artifact1',"Sethra's Artifact - Sailing Mastery")
  const b=build(g)
  const summary=calculate(b)
  assert.deepEqual(lifeEquipment(b).map(r=>r.group),['Shared','Shared','Gathering','Sailing','Sailing'])
  assert.deepEqual(lifeSources(b).filter(r=>r.slot).map(r=>r.group),['Shared','Shared','Gathering'])
  assert.equal(summary.stats.mastery,135)
  assert.equal(summary.stats.sailingMastery,0)
  assert.equal(lifeMastery(b,summary),535)
  assert.equal(lifeMastery(b,summary,'Sailing'),545)
  assert.deepEqual(lifeScores(b,summary),[{skill:'Sailing',mastery:545},{skill:'Gathering',mastery:535}])
  b.life[9]=210
  b.extra={mastery:7,sailingMastery:20}
  const before=calculate(b)
  const other={...b,lifeGear:{...g,skill:'Sailing'}}
  assert.equal(lifeMastery(b,before,'Sailing'),782)
  assert.equal(lifeMastery(b,before,'Sailing'),lifeMastery(other,calculate(other)))
  assert.equal(lifeMastery(b,before,'Trading'),142)
  assert.equal(lifeMastery(b,before,'Bartering'),0)
  assert.equal(lifeSkill(b),'Gathering')
})

test('gathering tools have independent proficiencies, one drop-rate effect and no generic mastery inflation',()=>{
  let g=emptyLifeGear
  for(const slot of gatheringTools)g=equipLife(g,'Gathering',slot,lifeOptions(slot,'Gathering')[0],20)
  const b=build(g)
  assert.deepEqual(lifeBonuses(b),{gatherRate:30})
  assert.equal(lifeMastery(b,calculate(b)),0)
  const sources=lifeSources(b)
  for(const slot of gatheringTools){
    const source=sources.find(row=>row.slot===slot)
    assert.equal(source.effects[lifeSlots[slot]+' Mastery'],400)
    assert.equal(source.effects['Gathering Time'],slot==='hoe'?-11:11)
  }
  assert.equal(lifeEquipment(b).filter(row=>row.stats.gatherRate===30).length,6)
  assert.equal(lifeBonuses(build(g,'Fishing')).gatherRate,undefined)
  g=put(g,'Gathering','alchemy_stone',"Shining Khan's Heart: Life")
  assert.equal(lifeBonuses(build(g)).gatherRate,55)
  assert.equal(lifeBonuses(build(g,'Fishing')).gatherRate,25)
})

test('weapons, tools, outfits, back pieces, knots and the shared orb follow the active skill',()=>{
  let g=put(emptyLifeGear,'Hunting','matchlock','[Hunting] Master Matchlock',10)
  g=put(g,'Hunting','sniperrifle','[Hunting] Marni Sniper Rifle',10)
  g=put(g,'Hunting','knot','Bear Necessities Knot')
  g=put(g,'Cooking','knot','Canape Knot')
  g=put(g,'Fishing','fishingchair','Manos Fishing Chair',20)
  g=put(g,'Fishing','back',"Lil' Otter Fishing Carrier")
  g=put(g,'Fishing','outfit_armor',"Professional Fisher's Uniform (Costume)")
  g=put(g,'Fishing','orb','Evergreen Orb',15)
  assert.equal(g.claw,true)
  assert.deepEqual(g.knots,['Hunting','Cooking'])
  assert.equal(lifePiece(g,'Cooking','orb').level,15)
  assert.deepEqual(lifeBonuses(build(g,'Hunting')),{huntingDamage:9000,huntingExp:30,lifeExp:90})
  assert.deepEqual(lifeBonuses(build(g,'Cooking')),{cookingExp:15,cookTime:-2,lifeExp:90})
  assert.deepEqual(lifeBonuses(build({...g,claw:false},'Cooking')),{lifeExp:90})
  assert.deepEqual(lifeBonuses(build(g,'Fishing')),{lifeExp:90,fishingMastery:500,fishingExp:60,fishing:1,durabilityResist:10,autoFish:-10})
  assert.deepEqual(lifeBonuses(build(g,'Sailing')),{lifeExp:90})
  for(const [level,value] of orbExp.entries()){
    assert.equal(lifeBonuses(build({...g,orb:level},'Farming')).lifeExp,value)
  }
  assert.deepEqual(equipLife(g,'Hunting','knot').knots,['Cooking'])
})

test('artifact pairs remember dormant sockets and count active stones and a set once',()=>{
  let g=put(emptyLifeGear,'Alchemy','artifact1',"Sethra's Artifact - Alchemy Mastery")
  g=setLifeSockets(g,'Alchemy',hand)
  assert.deepEqual(lifeStones(g,'Alchemy'),hand)
  assert.deepEqual(activeBuilderStones(g,'Alchemy'),[764002,764002,0,0])
  assert.deepEqual(lifeBonuses(build(g,'Alchemy')),{alchemyMastery:10,mastery:10})
  g=put(g,'Alchemy','artifact2',"Sethra's Artifact - Life Skill Mastery")
  const active=build(g,'Alchemy')
  assert.deepEqual(lifeBonuses(active),{alchemyMastery:10,mastery:52})
  assert.equal(lifeSources(active).at(-1).name,'Hand of Manos')
  assert.equal(lifeEquipment(active).length,6)
  assert.deepEqual(lifeBonuses(build(g,'Cooking')),{})
  const takenOff=equipLife(g,'Alchemy','artifact1')
  assert.deepEqual(lifeStones(takenOff,'Alchemy'),hand)
  assert.deepEqual(lifeBonuses(build(takenOff,'Alchemy')),{mastery:12})
  assert.deepEqual(lifeEquipment(build(takenOff)).map(row=>row.slot),['artifact2','lightstone3','lightstone4'])
  assert.equal(setLifeSockets(g,'Alchemy',[764002]),g)
  assert.equal(setLifeSockets(g,'Alchemy',[0,0,-400,0]),g)
  const mixed=setLifeSockets(g,'Alchemy',[758001,disruptId,0,0])
  assert.equal(lifeBonuses(build(mixed,'Alchemy')).ap,2)
  const disrupt=lifeEquipment(build(mixed)).find(row=>row.slot==='lightstone2')
  assert.equal(disrupt.effects['Special Attack Evasion Rate'],1)
  assert.equal(disrupt.id,undefined)
})

test('all Lifeskill recipes round-trip, including the builder-specific ingredients and total effects',()=>{
  const recipes=builderRecipes.filter(row=>row.life)
  assert.equal(recipes.length,82)
  for(const recipe of recipes){
    assert.equal(findBuilderSet([...recipe.ids].reverse()),recipe)
    assert.ok([3,4].includes(recipe.ids.length))
    assert.ok(Object.values(builderStoneEffects(recipe.ids)).every(Number.isFinite))
  }
  const total=name=>builderStoneEffects(recipes.find(row=>row.name===name).ids)
  assert.deepEqual(total('Hand of Manos'),{mastery:45})
  assert.deepEqual(total('Choice & Focus: Gathering'),{gatheringMastery:-500,gatheringExp:41,lifeExp:3})
  assert.deepEqual(total('Fundamentals of Cooking'),{cookTime:-2,cookingExp:13,cookingMastery:35})
  assert.deepEqual(total('A Fragment of a Star'),{alchemyTime:-2,alchemyExp:13,alchemyMastery:35})
  assert.deepEqual(total('Clang! Clang!'),{processRate:20,processingExp:13,processingMastery:35})
  assert.deepEqual(total('Blink of an Eye'),{reload:10,huntingExp:13,huntingMastery:30})
  assert.deepEqual(total("Ocean's Embrace"),{mermaid:3,sailingExp:13,barterExp:13,sailingMastery:50})
  assert.deepEqual(builderStoneEffects([758217,760001,760002,0]),{attackLevel:1.5,dr:3,eva:6})
  assert.equal(findBuilderSet([762204,762205,758203,764012])?.name,'Prayer for Victory')
  assert.equal(findBuilderSet([764011,764011,762002,766101]),undefined)
})

test('cloning a slot preserves destination skill, other slots and the opposite side’s sockets',()=>{
  let source=put(emptyLifeGear,'Alchemy','artifact2',"Sethra's Artifact - Alchemy Mastery")
  source=setLifeSockets(source,'Alchemy',hand)
  source=equipLife(source,'Alchemy','ring1',ring,10)
  let target=put({...emptyLifeGear,skill:'Gathering'},'Alchemy','artifact1',"Margahan's Artifact")
  target=setLifeSockets(target,'Alchemy',[764007,764007,0,0])
  target=equipLife(target,'Gathering','armor',manos,18)
  const artifact=copyLifeSlot(source,target,'Alchemy','artifact2')
  assert.equal(artifact.skill,'Gathering')
  assert.deepEqual(lifeStones(artifact,'Alchemy'),[764007,764007,764002,766101])
  assert.deepEqual(lifeStones(target,'Alchemy'),[764007,764007,0,0])
  assert.equal(lifePiece(artifact,'Gathering','armor').level,18)
  assert.deepEqual(lifePiece(artifact,'Alchemy','artifact1'),lifePiece(target,'Alchemy','artifact1'))
  assert.equal(copyLifeSlot(source,target,'Alchemy','armor'),target)
  assert.equal(lifePiece(copyLifeSlot(source,artifact,'Alchemy','ring1'),'Hunting','ring1').level,10)
})

test('existing utility plans keep their manual values, with automatic pieces taking precedence for matching slots',()=>{
  const manual={
    ...emptyLifeGear,separate:true,
    tools:{'Gathering.clothes':{id:705517,level:19,mastery:230,exp:16}},
    pairs:{Gathering:{artifacts:['sethra-Gathering',''],stones:[764003,0,0,0]}},
  }
  assert.ok(lifeGearSchema.safeParse(manual).success)
  assert.deepEqual(lifeBonuses({...blankBuild('old','legacy'),lifeGear:manual}),{gatheringMastery:245,gatheringExp:16})
  const armor=equipLife(manual,'Gathering','armor',manos,20)
  assert.equal(lifeBonuses(build(armor)).gatheringMastery,415)
  const pair=put(armor,'Gathering','artifact2',"Sethra's Artifact - Life Skill Mastery")
  assert.equal(lifeBonuses(build(pair)).gatheringMastery,400)
  assert.equal(lifeBonuses(build(pair)).mastery,7)
  assert.equal(lifeBonuses(build(pair,'Fishing')).gatheringMastery,undefined)
  assert.deepEqual(lifeBonuses({...blankBuild('old','legacy'),lifeGear:pair}),{gatheringMastery:245,gatheringExp:16})
  assert.deepEqual(equipLife(equipLife(pair,'Gathering','artifact2'),'Gathering','armor').tools,manual.tools)
})

test('library and full or utility documents retain all loadouts while invalid skill, slot and stage edits fail closed',()=>{
  let g=emptyLifeGear
  for(const skill of lifeSkills){
    for(const slot of [...sharedSlots,...skillSlots(skill)]){
      const first=lifeOptions(slot,skill)[0]
      if(first)g=equipLife(g,skill,slot,first,first.max)
    }
    g=setLifeSockets(g,skill,hand)
  }
  const b=build(g,'Bartering')
  const library={active:b.id,builds:[b]}
  assert.deepEqual(readLibrary(decode(library)),library)
  assert.deepEqual(readDocument(decode(documentFor(b,'build'))).build,b)
  assert.deepEqual(readDocument(decode(documentFor(b,'lifeGear'))).build.lifeGear,b.lifeGear)
  assert.equal(lifeScores(b,calculate(b)).length,11)
  const armor={key:manos.key,level:20},accessory={key:ring.key,level:1}
  for(const patch of [
    {skill:'Fishing2'},
    {skill:'Barter'},
    {shared:{ring1:armor}},
    {shared:{ring2:{...accessory,level:11}}},
    {shared:{orb:{key:lifeOrb.key,level:15}}},
    {shared:{mystery:accessory}},
    {shared:{ring1:{...accessory,extra:3}}},
    {loadouts:{Trade:{}}},
    {loadouts:{Fishing:{pieces:{armor}}}},
    {loadouts:{Gathering:{pieces:{ring1:accessory}}}},
    {loadouts:{Gathering:{pieces:{armor:{...armor,level:21}}}}},
    {loadouts:{Gathering:{pieces:{armor:{...armor,level:1.5}}}}},
    {loadouts:{Gathering:{pieces:{armor:{key:'unknown',level:0}}}}},
    {loadouts:{Gathering:{pieces:{armor:{...armor,level:-1}}}}},
    {loadouts:{Gathering:{stones:[764001,764002,0]}}},
    {loadouts:{Gathering:{stones:[764001,764002,0,20000000]}}},
    {loadouts:{Gathering:{stones:[764001,764002,0,'0']}}},
    {loadouts:{Gathering:{unknown:4}}},
  ]){
    const forged={...b,lifeGear:{...b.lifeGear,...patch}}
    assert.equal(readLibrary({active:b.id,builds:[forged]}),null,JSON.stringify(patch))
    assert.equal(readDocument(documentFor(forged,'lifeGear')),null,JSON.stringify(patch))
  }
})
