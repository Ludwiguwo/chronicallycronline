import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync} from 'node:fs'
import { gunzipSync } from 'node:zlib'
import 'tsx/esm'
const gear=(file)=>import('../src/features/gear/'+file+'.ts')
const {classNames}=await import('../src/lib/classes.ts')
const {materials,materialIcon}=await import('../src/features/enhance/prices.ts')
const {dropIcons}=await import('../src/features/grind/dropIcons.ts')
const {equipment,gearGrade,marketId,gearIcon,equipmentName,levelChoices,equipmentFor,cupVariant,pieceStats,cups,canUseCup,extraListings,slots,pieceByKey,canonicalPiece,pieceIcon,marketLevel}=await gear('equipment')
const {variantsFor,orderedEquipment,sorting,selectedPiece}=await gear('equipmentSelection')
const {gearItemUrl,builderTabIcons}=await gear('itemArtwork')
const root=(path)=>new URL('../'+path,import.meta.url)
const read=(path)=>JSON.parse(readFileSync(root(path),'utf8'))
const digest=(bytes)=>createHash('sha256').update(bytes).digest('hex')
const fingerprint=(data)=>digest(JSON.stringify(data))
const market=new Map(read('src/data/market-directory.json').rows)
const marketLadders=JSON.parse(gunzipSync(readFileSync(root('server/market/snapshots/EU-equipment.json.gz'))))
for (const {id,name} of marketLadders.variants) {
  if (market.has(id)) assert.equal(market.get(id), name)
  else market.set(id, name)
}
const reference=read('docs/sources/equipment-checks.json')
const sources=read('docs/sources/item-sources.json')

test('each item lookup has its reviewed WebP, including every market and bound material',()=>{
  const ids=read('src/features/gear/itemArtwork.json')
  assert.equal(ids.length,3554)
  assert.deepEqual(ids,Object.keys(sources).map(Number))
  assert.deepEqual(readdirSync(root('public/gear/items')).sort(),ids.map(id=>id+'.webp').sort())
  for(const id of ids){
    const src=gearItemUrl(id)
    assert.equal(src,'/gear/items/'+id+'.webp')
    const bytes=readFileSync(root('public'+src))
    const [url,sha256]=sources[id]
    assert.match(url,/^https:\/\/(?:assets\.garmoth\.com|s1\.pearlcdn\.com|bdocodex\.com)\//)
    assert.equal(digest(bytes),sha256,url)
    assert.equal(bytes.toString('ascii',8,12),'WEBP',url)
    assert.equal(bytes.readUInt32LE(4)+8,bytes.length,url)
  }
  for(const material of Object.values(materials))assert.ok(sources[materialIcon(material)],material.name)
  for(const key of ['edana','ascentWeapon','dawnStone','cron','dim','causality0']){
    assert.ok(materials[key].art)
    assert.equal(materials[key].item,undefined)
  }
  for(const cls of classNames)for(const slot of slots)for(const [id,n] of extraListings(slot,cls))assert.ok(sources[id],n)
})

test('all 97 named monster zone drops use the matching local item image',()=>{
  assert.equal(Object.keys(dropIcons).length,97)
  for(const [name,id] of Object.entries(dropIcons)){
    assert.equal(market.get(id),name)
    assert.ok(sources[id],name)
    assert.equal(gearItemUrl(id),'/gear/items/'+id+'.webp',name)
  }
})

test('every planner image outside the item directory matches a reviewed source and checksum',()=>{
  const artwork=read('docs/sources/planner-artwork.json')
  const files=readdirSync(root('public/gear'),{recursive:true,withFileTypes:true})
    .filter(entry=>entry.isFile())
    .map(entry=>(entry.parentPath+'/'+entry.name).replaceAll('\\','/').split('/public/').at(-1))
    .filter(path=>!path.startsWith('gear/items/')).map(path=>'/'+path).sort()
  const supplemental=files.filter(path=>path.startsWith('/gear/skills/patch/'))
  assert.equal(supplemental.length,373)
  assert.equal(files.length-supplemental.length,1401)
  assert.deepEqual(files,Object.keys(artwork).sort())
  for(const path of files){
    const [url,sha256]=artwork[path]
    if(path.startsWith('/gear/skills/patch/')){
      assert.match(url,/^https:\/\/bdocodex\.com\/items\/new_icon\/04_pc_skill\/01_pc_skill\/[\w]+\/[\w]+\.webp$/)
      assert.equal(path.split('/').at(-1),url.split('/').at(-1))
    }else assert.match(url,/^https:\/\/assets\.garmoth\.com\//)
    assert.match(path,/\.(webp|png|svg)$/)
    assert.equal(digest(readFileSync(root('public'+path))),sha256,path+' from '+url)
  }
  assert.deepEqual(Object.values(builderTabIcons).sort(),files.filter(path=>path.startsWith('/gear/menu/')))
})

test('all public class and slot selectors retain their names, grade, artwork, stage counts, seven orders and exact linked variants',()=>{
  let choices=0,stages=0,linked=0
  const images=new Set()
  assert.equal(reference.length,107)
  assert.equal(sorting.length,7)
  const publicRows=(rows)=>rows.filter(g=>g.family!=='Preonne'&&g.key!=='khan-life')
  for(const [slot,cls,size,count,itemsHash,orderHash,variantHash] of reference){
    const name=cls+' '+slot
    const list=publicRows(equipmentFor(slot,cls))
    assert.equal(list.length,size,name)
    const rows=list.map(g=>{
      const id=gearIcon(g,cls),title=equipmentName(g,cls),marketKey=marketId(g,cls),levels=levelChoices(g,cls)
      assert.ok(sources[id],title)
      if(marketKey)assert.equal(market.get(marketKey),title)
      images.add(id)
      const indices=levels.map(l=>marketLevel(g,l))
      assert.deepEqual(indices,[...new Set(indices)].sort((a,b)=>a-b),title)
      if(g.caphras)assert.ok(levels.includes(5),title)
      for(const level of levels) {
        const piece={key:g.key,level}
        assert.equal(pieceIcon(piece,cls),id,title)
        assert.ok(Object.values(pieceStats(piece,cls)).every(Number.isFinite),title)
      }
      return [g.key,id,title,gearGrade(g,cls),levels.length]
    })
    assert.equal(fingerprint(rows),itemsHash,name+' rows')
    assert.equal(rows.reduce((n,r)=>n+r.at(-1),0),count,name+' stages')
    const orders=sorting.map(sort=>publicRows(orderedEquipment(slot,cls,sort)).map(g=>list.indexOf(g)))
    for(const order of orders)assert.deepEqual(order.toSorted((a,b)=>a-b),list.map((_,i)=>i),name)
    assert.equal(fingerprint(orders),orderHash,name+' orders')
    const groups=list.map(g=>{
      const variants=variantsFor(g,cls)
      assert.equal(variants.length>0,!!g.variants,g.name)
      if(variants.length){
        assert.ok(variants.includes(g)&&variants.length>1,g.name)
        linked++
      }
      return variants.map(v=>list.indexOf(v))
    })
    assert.equal(fingerprint(groups),variantHash,name+' variants')
    choices+=size
    stages+=count
  }
  assert.deepEqual([choices,stages,linked,images.size],[4724,60323,1390,1910])
})

test('named reform choices and their base plus cup have identical stats, price identity and image',()=>{
  for(const item of equipment.filter(canUseCup)){
    const variant=cupVariant.get(item.key)
    assert.ok(variant,item.name)
    const cup=cups.find(c=>c.type===item.type).id
    for(const level of levelChoices(item)){
      const normal={key:item.key,level,cup}
      const named={key:variant.key,level}
      assert.deepEqual(canonicalPiece(named),normal)
      assert.deepEqual(selectedPiece(variant,'Warrior',{key:item.key,level}),normal)
      assert.deepEqual(selectedPiece(item,'Warrior',normal),{key:item.key,level})
      assert.equal(pieceIcon(normal,'Warrior'),variant.icon)
      const a=pieceStats(normal),b=pieceStats(named)
      for(const key of new Set([...Object.keys(a),...Object.keys(b)]))assert.equal(a[key]??0,b[key]??0,item.name+' '+level+' '+key)
    }
  }
})

test('the Dosa exception uses the actual Hwando sprite and a DEC selection maps to +10 on a 20-step weapon',()=>{
  const dosa=equipmentFor('main','Dosa').find(g=>equipmentName(g,'Dosa')==='Ultimate Elsh Hwando')
  assert.equal(gearIcon(dosa,'Dosa'),746603)
  assert.match(sources[746603][0],/\/00746603\.webp$/)
  const p=selectedPiece(pieceByKey.get('kzarka'),'Dosa',{key:'sov-main',level:10,reforges:[2],reforgeSlots:[3],price:100})
  assert.deepEqual(p,{key:'kzarka',level:-6})
  assert.equal(marketLevel(pieceByKey.get(p.key),p.level),10)
})
