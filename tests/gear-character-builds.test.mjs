import {test} from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const gear=file=>import('../src/features/gear/'+file+'.ts')
const {blankBuild,withClass,calculate}=await gear('build')
const {equipmentFor,pieceIcon,pieceLabel,cups}=await gear('equipment')
const {readLibrary,documentFor}=await gear('validation')
const {copyEquipment,canCopyEquipment}=await gear('copyEquipment')
const {addBuild,characterBuilds,editBuild,detachCharacter,revision,restoreRevision}=await gear('characterBuilds')
const library=b=>({active:b.id,builds:[b]})
const blank=id=>blankBuild('Build '+id,id)
const valid=lib=>{assert.ok(readLibrary(lib));return lib}

test('new character builds share levels and progression while equipment, notes and presets stay separate',()=>{
  const first=blank('one')
  first.character='Altar'
  first.level=58
  first.gear.main={key:'sov-main',level:3}
  first.notes='Route'
  first.crystals[0]=15667
  first.session.ids=[9692]
  first.fitness=[13,0,0]
  first.fitnessOn=true
  first.life[0]=145
  first.blessings={sun:true,moon:false}
  first.journal=['main']
  first.treasures=['0-0']
  const two=blank('two')
  const life={...blank('life'),kind:'life'}
  const l=valid(addBuild(addBuild(addBuild(library(first),two,'one'),life,'two'),blank('independent')))
  assert.deepEqual(characterBuilds(l,'life').map(b=>b.id),['one','two','life'])
  const [,b,c]=l.builds
  for(const copy of [b,c]){
    assert.equal(copy.character,first.character)
    for(const k of ['level','fitness','fitnessOn','life','blessings','journal','treasures'])assert.deepEqual(copy[k],first[k])
    assert.equal(copy.notes,'')
    assert.deepEqual(copy.gear,{})
    assert.equal(copy.crystals[0],0)
    assert.deepEqual(copy.session.ids,[])
  }
  const changed=valid(editBuild(l,{...withClass(b,'Ranger'),level:65,blessings:{sun:false,moon:true},fame:1143,gear:{ring2:{key:'kh-ring',level:6}}}))
  assert.equal(pieceLabel(changed.builds[0].gear.main,'Ranger'),'TRI: Sovereign Longbow')
  assert.notEqual(pieceIcon(first.gear.main,'Warrior'),pieceIcon(changed.builds[0].gear.main,changed.builds[0].cls))
  assert.equal(changed.builds[0].gear.ring2,undefined)
  assert.equal(changed.builds[2].cls,'Ranger')
  assert.equal(changed.builds[2].fame,1143)
  assert.equal(changed.builds[2].level,65)
  assert.deepEqual(changed.builds[2].blessings,{sun:false,moon:true})
  assert.equal(changed.builds[3].cls,'Warrior')
  assert.equal(changed.builds[3].level,60)
  assert.equal(changed.builds[0].notes,'Route')
  assert.equal(changed.builds[0].crystals[0],15667)
  assert.equal('characterGroups' in documentFor(changed.builds[0],'build').payload,false)
  assert.deepEqual(restoreRevision(changed,revision(l,changed)),l)
  const separate=valid(detachCharacter(changed,'two'))
  const edited=valid(editBuild(separate,{...separate.builds[1],level:35}))
  assert.deepEqual(edited.builds.map(b=>b.level),[65,35,65,60])
  assert.deepEqual(restoreRevision(separate,revision(changed,separate)),changed)
  const ungrouped=valid(detachCharacter(separate,'one'))
  assert.equal(ungrouped.characterGroups,undefined)
})

test('old and imported builds never link by a coincidental name or class and group IDs must refer to distinct saves',()=>{
  const l=valid({active:'a',builds:[blank('a'),blank('b'),blank('c')]})
  const next=editBuild(l,{...l.builds[0],level:1})
  assert.deepEqual(next.builds.map(b=>b.level),[1,60,60])
  for(const characterGroups of [[['a']], [['a','a']], [['a','z']], [['a','b'],['b','c']]]){
    assert.equal(readLibrary({...l,characterGroups}),null)
  }
  const linked=addBuild(l,blank('d'),'a')
  const imported=addBuild(linked,{...blank('e'),character:'Altar'})
  assert.deepEqual(characterBuilds(imported,'e').map(b=>b.id),['e'])
})

test('item copies retain sparse reforge slots and their prices, arena sockets, Caphras, cups, book and only the matching artifact pair',()=>{
  const a=blank('source')
  const arena=equipmentFor('helmet','Warrior').find(g=>g.family==='Arena of Solare')
  a.gear.main={key:'sov-main',level:3,reforges:[15,9],reforgeSlots:[1,4],price:0}
  a.gear.helmet={key:arena.key,level:0,solare:[0,1]}
  a.gear.sub={key:'kutum',level:5,caphras:20}
  a.gear.ring1={key:'kh-ring',level:8,cup:cups.find(c=>c.type==='ring').id}
  a.extras={book:{key:equipmentFor('book','Warrior')[0].key,level:0}}
  a.artifacts=['dehkia-dr','kabua']
  a.stones=[766101,764001,758003,758003]
  const b={...blank('target'),artifacts:['kabua','kabua'],stones:[0,0,758010,758011]}
  valid(library(a))
  for(const slot of ['main','helmet','sub','ring1','book']){
    const copy=copyEquipment(a,b,slot)
    valid(library(copy))
    const result=slot==='book'?copy.extras[slot]:copy.gear[slot]
    const before=slot==='book'?a.extras[slot]:a.gear[slot]
    assert.deepEqual(result,before)
    assert.notEqual(result,before)
    assert.deepEqual(copy.stones,b.stones)
    assert.equal(copy.id,b.id)
    assert.equal(canCopyEquipment(a,a,slot),false)
    assert.equal(canCopyEquipment(a,{...b,kind:'life'},slot),false)
  }
  const art=copyEquipment(a,b,'artifact1')
  valid(library(art))
  assert.deepEqual(art.artifacts,['dehkia-dr','kabua'])
  assert.deepEqual(art.stones,[...a.stones.slice(0,2),...b.stones.slice(2)])
  assert.deepEqual(b.stones,[0,0,758010,758011])
  assert.deepEqual(copyEquipment(art,b,'artifact2').stones,b.stones)
  assert.ok(calculate(art).stats.hp>0)
})

test('a single undo restores every destination of a multi-item action without changing selection or list order',()=>{
  const a=blank('a'),b=blank('b'),c=blank('c')
  a.gear.main={key:'bs-main',level:5}
  const before=valid({active:a.id,builds:[a,b,c]})
  const next=valid({...before,builds:before.builds.map(other=>copyEquipment(a,other,'main'))})
  const delta=revision(before,next)
  assert.deepEqual(delta.builds.map(b=>b.id),['b','c'])
  const restored=restoreRevision({...next,active:'b',builds:next.builds.toReversed()},delta)
  assert.equal(restored.active,'b')
  assert.deepEqual(restored.builds,before.builds.toReversed())
  assert.equal(canCopyEquipment(a,b,'awake'),false)
  assert.equal(canCopyEquipment({...a,gear:{awake:{key:'sov-awake',level:5}}},withClass(b,'Shai'),'awake'),false)
})

test('unlinked comparisons propagate character changes only inside their own snapshot',async()=>{
  const {newComparison,changeComparison,comparisonSource}=await gear('comparisonSession')
  const b=blank('a')
  const linked=addBuild(library(b),blank('b'),'a')
  const saved=addBuild(linked,blank('c'))
  let state=newComparison()
  const send=action=>{state=changeComparison(state,action)}
  const read=()=>comparisonSource(state,b,saved)
  send({type:'unlink',id:'b',library:saved})
  send({type:'edit',id:'b',build:{...read().second,level:57,gear:{ring2:{key:'kh-ring',level:5}}}})
  assert.deepEqual(read().library.builds.map(x=>x.level),[57,57,60])
  assert.deepEqual(saved.builds.map(x=>x.level),[60,60,60])
  assert.deepEqual(read().library.builds[0].gear,{})
  send({type:'select',id:'a'})
  send({type:'reset',id:'a'})
  assert.deepEqual(read().library.builds.map(x=>x.level),[60,60,60])
  assert.equal(read().library.builds[1].gear.ring2.key,'kh-ring')
  send({type:'link'})
  assert.deepEqual(read().library.builds[1].gear,{})
})
