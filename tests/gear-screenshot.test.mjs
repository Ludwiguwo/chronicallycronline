import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { load } from './markup.mjs'
import 'tsx/esm'

const { calculate, templateBuild, templates, withClass } = await import('../src/features/gear/build.ts')
const { classNames } = await import('../src/lib/classes.ts')
const { equipmentFor, levelChoices, pieceIcon, reforgeIcon, slots } = await import('../src/features/gear/equipment.ts')
const { crystalIconId } = await import('../src/features/gear/crystals.ts')
const { buffById } = await import('../src/features/gear/consumables.ts')
const { buffIconUrl } = await import('../src/features/gear/loadoutArtwork.ts')
const { magicDrAdjustment } = await import('../src/features/gear/railBase.ts')
const { classEmblemUrl, gearItemUrl, emptySlotUrl } = await import('../src/features/gear/itemArtwork.ts')
const { emptyPrices } = await import('../src/features/gear/pricing.ts')
const {
  ringSlots,
  screenshotData,
  screenshotDefaults,
  screenshotDescription,
  screenshotPriceRequests,
  screenshotSections,
  screenshotSilver,
  screenshotSlots,
} = await import('../src/features/gear/screenshot.ts')
const { screenshotSources, renderScreenshot } = await import('../src/features/gear/screenshotCanvas.ts')
const css = registerHooks({
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { default: ScreenshotPage } = await import('../src/features/gear/ScreenshotPage.tsx')
const { Planner } = await import('../src/features/gear/shared.tsx')
css.deregister()

function snapshot(b, options = {}, silver) {
  return screenshotData(b, calculate(b), { ...screenshotDefaults, ...options }, silver)
}

test('all seven screenshot sections start enabled without including build names, notes or item prices', () => {
  const b = templateBuild('blackstar', 'example', 'Active build')
  b.character = 'Private character'
  b.notes = 'Private notes'
  b.gear.main.price = 9876543
  const value = { b, summary: calculate(b), library: { active: b.id, builds: [b, templateBuild('season')] } }
  const $ = load(renderToStaticMarkup(h(Planner.Provider, { value }, h(ScreenshotPage))))
  assert.equal($('h2').text(), 'Screenshot Area')
  assert.equal($('button[aria-label="Previous build"]').attr('disabled'), '')
  assert.equal($('button[aria-label="Next build"]').attr('disabled'), undefined)
  assert.equal($('button[aria-label="Screenshot build"]').length, 1)
  assert.equal($('button[role="checkbox"]').length, 7)
  for (const [i, key] of Object.keys(screenshotSections).entries()) {
    assert.equal($('label').eq(i).text(), screenshotSections[key])
    assert.equal($('button[role="checkbox"]').eq(i).attr('aria-checked'), 'true')
  }
  assert.match($('.gear-shot-actions').text(), /Take Screenshot/)
  assert.match($('figure').text(), /Blackstar Longsword/)
  assert.match($('figure').text(), /Rebellious Spirit Crystal/)
  assert.match($('figure').text(), /Private character Lv\./)
  assert.doesNotMatch($('figure').text(), /Private notes|Active build|9876543|9,876,543|undefined|NaN/)
  b.character = ' '
  assert.equal(snapshot(b).gear.header, 'User Lv. ' + b.level)
  assert.doesNotMatch(screenshotDescription(snapshot(b)), /Active build/)
})

test('all seven switches gate their fields and a blank selection cannot generate a PNG', async () => {
  const b = templateBuild('blackstar', 'private-id', 'Private build')
  b.character = 'Private character'
  b.notes = 'Private notes'
  b.addons[0].note = 'Private rotation'
  b.session.prices[9692] = 67891234
  b.session.inventory[9692] = 55443
  b.gear.main.price = 918273645
  const keys = Object.keys(screenshotSections)
  const summary = calculate(b)
  for (let mask = 0; mask < 2 ** keys.length; mask++) {
    const options = Object.fromEntries(keys.map((key, index) => [key, !!(mask & (1 << index))]))
    const data = screenshotData(b, summary, options, '918,273,645')
    const visible = screenshotDescription(data)
    assert.equal(visible.includes('Private character'), options.gear && options.name)
    assert.equal(visible.includes('918,273,645'), options.gear && options.silver)
    assert.equal(visible.includes('All Accuracy'), options.gear && options.stats)
    assert.equal(visible.includes('Simple Cron Meal'), options.gear && options.consumables)
    assert.equal(visible.includes('Blackstar Longsword'), options.gear || options.details)
    assert.equal(visible.includes('Rebellious Spirit Crystal'), options.crystals)
    assert.equal(!!data.details.length, options.details)
    assert.equal(data.hasContent, options.gear || options.details || options.crystals)
    assert.doesNotMatch(
      JSON.stringify(data),
      /private-id|Private build|Private notes|Private rotation|67891234|55443|918273645/,
    )
    if (!data.hasContent) {
      assert.deepEqual(screenshotSources(data), [])
      assert.equal(visible, '')
      await assert.rejects(renderScreenshot(data), /No screenshot sections/)
    }
  }
})

test('the 22-slot ring uses class-specific art, enhancement levels, nested stones and the live score', () => {
  const b = templateBuild('blackstar')
  b.cls = 'Ranger'
  b.extra = { critDmg: 0.5, resistStun: 8, resistDown: 7, resistFloat: 6 }
  const summary = calculate(b)
  const card = snapshot(b)
  const sources = screenshotSources(card)
  assert.ok(sources.includes(classEmblemUrl('Ranger')))
  assert.equal(new Set(sources).size, sources.length)
  assert.equal(ringSlots.length, 22)
  for (const slot of slots) {
    const item = card.items.find((row) => row.slot === slot)
    assert.equal(item.id, pieceIcon(b.gear[slot], b.cls))
    assert.ok(sources.includes(gearItemUrl(item.id)))
    assert.equal(sources.includes(emptySlotUrl(slot)), false)
  }
  assert.deepEqual(card.details.map(item=>item.slot),[
    'main','awake','sub','helmet','chest','gloves','shoes','artifact1','artifact2',
    'ring1','ring2','ear1','ear2','necklace','belt','alchemy',
  ])
  assert.match(card.items[0].label, /^V Blackstar Longbow/)
  assert.equal(card.items.find((item) => item.slot === 'artifact1').children.length, 2)
  assert.deepEqual(
    card.gear.score.map(([, value]) => Number(value)),
    [summary.ap, summary.aap, summary.dp, summary.score],
  )
  assert.deepEqual(
    card.gear.stats.resists.map(([, value]) => parseFloat(value)),
    [8, 0, 7, 6].map((n) => n + summary.stats.resist),
  )
  assert.equal(card.gear.stats.attack[1][1], summary.stats.critDmg + summary.stats.special + ' %')
  assert.equal(card.width, 795)
  assert.equal(card.rightX, 411)
  assert.equal(card.height, Math.max(card.gearHeight, card.rightHeight))
  b.stones[0] = 0
  const secondSocket = snapshot(b).items.find((item) => item.slot === 'artifact1').children
  assert.equal(secondSocket.length, 1)
  assert.equal(secondSocket[0].socket, 1)
  assert.equal(secondSocket[0].id, b.stones[1])
})

test('type-specific defense, class adjustments and named resistance modifiers stay separate', () => {
  const b = templateBuild('empty')
  b.cls = 'Sage'
  b.artifacts = ['lesha-meleeDr', 'lesha-rangedEva']
  b.extra = { magicDr: 3, meleeEva: 7, resistGrapple: 11, critDmg: 2, special: 3 }
  const stats = snapshot(b).gear.stats
  const s = calculate(b)
  assert.deepEqual(stats.defense[0].slice(1).map(Number), [s.stats.eva + 7, s.stats.eva + 12, s.stats.eva])
  assert.deepEqual(stats.defense[1].slice(1).map(Number), [s.dr + 6, s.dr, s.dr + 3 + magicDrAdjustment('Sage')])
  assert.equal(stats.resists[1][1], s.stats.resist + 11 + ' %')
  assert.equal(stats.attack[1][1], '5 %')
})

test('blank gear uses the real empty slot art and the original compact and expanded dimensions', () => {
  const b = templateBuild('empty')
  const compact = snapshot(b, { details: false, crystals: false, stats: false, name: false, silver: false })
  assert.deepEqual([compact.width, compact.height], [399, 486])
  const full = snapshot(b, { name: true, silver: true }, '0')
  assert.deepEqual([full.width, full.height, full.rightHeight], [795, 850, 44])
  const sources = screenshotSources(full)
  for (const [slot, [x, y]] of Object.entries(screenshotSlots)) {
    assert.ok(sources.includes(emptySlotUrl(slot)), slot)
    assert.ok(x >= 0 && x + 49 <= 399 && y >= 0 && y + 49 <= 410, slot)
  }
  assert.ok(sources.includes(gearItemUrl(1)))
  assert.equal(snapshot(b, { gear: false }).hasContent, false)
  b.extras = { book: { key: 'custom', name: 'Private account', custom: {}, level: 0 } }
  const custom = snapshot(b, { gear: false })
  assert.equal(custom.width, 384)
  assert.doesNotMatch(screenshotDescription(custom), /Private account/)
  assert.equal(custom.items[0].slot, 'book')
  assert.equal(custom.items[0].id, undefined)
  assert.equal(screenshotSources(custom).length, 0)
})

test('the wheel shows a planned lightstone beside its empty artifact while the list shows only equipped pieces', () => {
  const b = templateBuild('empty')
  b.unlocks.quest = 0
  b.crystals[12] = 15677
  b.crystals[0] = -17
  b.stones[0] = 758003
  b.session.ids = [-1, 9692]
  const card = snapshot(b)
  assert.deepEqual(
    card.iconBuffs.map((buff) => buff.src),
    [buffIconUrl(-1), gearItemUrl(9692)],
  )
  assert.equal(card.iconBuffs[0].label, buffById.get(-1).name)
  assert.ok(screenshotSources(card).includes(buffIconUrl(-1)))
  assert.deepEqual(card.textBuffs, [])
  assert.deepEqual(card.crystals.map(item=>item.id),[crystalIconId(-17),15677])
  assert.equal(card.inactiveCrystals,1)
  assert.equal(snapshot(b,{crystals:false}).inactiveCrystals,0)
  assert.ok(!screenshotSources(card).some((src)=>src.includes('/-')))
  assert.ok(screenshotSources(card).includes(gearItemUrl(758003)))
  assert.ok(screenshotSources(card).includes(emptySlotUrl('artifact1')))
  assert.deepEqual(card.gear.plannedStones.map(o=>[o.index,o.id]),[[0,758003]])
  assert.match(screenshotDescription(card),/Planned lightstone 1/)
  assert.equal(card.details.length,0)
  assert.ok(!screenshotSources(snapshot(b,{gear:false})).includes(gearItemUrl(758003)))
  b.buffsOn = false
  const lockedHP=calculate(b).stats.hp
  b.unlocks.quest = 1
  const onlyCrystals = snapshot(b, { gear: false, details: false })
  assert.deepEqual(screenshotSources(onlyCrystals), [gearItemUrl(crystalIconId(-17)), gearItemUrl(15677)])
  assert.deepEqual([onlyCrystals.width, onlyCrystals.height], [384, 84])
  assert.equal(onlyCrystals.inactiveCrystals,0)
  assert.equal(calculate(b).stats.hp-lockedHP,175)
  assert.deepEqual(snapshot(b).gear.buffs, [])
})

test('the exported crystal list uses public item order and full quantities while combat stats use unlocked slots', async()=>{
  const {readGarmothPreset}=await import('../src/features/gear/presetCodes.ts')
  const b=readGarmothPreset({name:'Upper corners',export:{1:15672,3:15672,4:15677,7:15677,15:15641,30:15281}},templateBuild('empty')).build
  const card=snapshot(b)
  assert.deepEqual(card.crystals.map(row=>row.label),[
    'HAN Dawn Crystal - All AP', "Ancient Spirit's Crystal - Swiftness", '2x Corrupted Magic Crystal', '2x Rebellious Spirit Crystal',
  ])
  assert.equal(card.inactiveCrystals,2)
  assert.equal(card.gear.stats.attack[1][1],'10 %')
  b.unlocks.heart=2
  assert.equal(snapshot(b).inactiveCrystals,2)
  b.gear.awake=templateBuild('blackstar').gear.awake
  const awake=snapshot(b)
  assert.equal(awake.inactiveCrystals,1)
  assert.deepEqual(awake.crystals,card.crystals)
  assert.equal(awake.gear.stats.attack[1][1],'22 %')
})

test('silver reports missing quotes honestly and a zero override remains a known price', () => {
  const b = templateBuild('empty')
  assert.equal(screenshotSilver(b, emptyPrices), '0')
  b.gear.main = { key: 'bs-main', level: 5 }
  assert.equal(screenshotSilver(b, emptyPrices), 'Unpriced')
  b.gear.helmet = { key: 'labreska', level: 3, price: 18750000000 }
  assert.equal(screenshotSilver(b, emptyPrices), 'Known subtotal · 18,750,000,000')
  b.gear.main.price = 0
  assert.equal(screenshotSilver(b, emptyPrices), '18,750,000,000')
  b.session.ids = [9692, 795]
  b.extras = { book: { key: 'custom', name: 'Custom book', level: 0, custom: {}, price: 250000000 } }
  assert.equal(screenshotSilver(b, emptyPrices), '19,000,000,000')
  assert.equal(screenshotPriceRequests(b).basic, '')
})

test('pre-PRI badges, Caphras, reforge stones and cups match the equipped piece', () => {
  const b = templateBuild('sovereign')
  b.gear.main.reforges = [1, 11]
  b.gear.necklace.cup = 820974
  b.gear.gloves = { key: 'bheg', level: 5, caphras: 10 }
  const rows = snapshot(b).items
  assert.equal(rows.find((item) => item.slot === 'main').children.length, 2)
  assert.equal(rows.find((item) => item.slot === 'necklace').children[0].id, 820974)
  assert.equal(rows.find((item) => item.slot === 'necklace').id, pieceIcon(b.gear.necklace, b.cls))
  assert.equal(rows.find((item) => item.slot === 'gloves').caphras, 10)
  const reform=snapshot(b).details.find(item=>item.slot==='necklace')
  assert.match(reform.label,/Dawnbound/)
  assert.deepEqual(reform.children,[])
  assert.ok(!screenshotSources(snapshot(b)).includes(gearItemUrl(820974)))
  assert.match(screenshotDescription(snapshot(b)),/Bheg.* C10/)
  for (let id = 0; id < 22; id++) {
    b.gear.main.reforges = [id]
    const data = snapshot(b)
    const child = data.items.find((item) => item.slot === 'main').children[0]
    assert.equal(child.han, id >= 11)
    assert.equal(child.id, reforgeIcon(id))
    assert.ok(screenshotSources(data).includes(gearItemUrl(child.id)))
  }
  for (const [level, badge] of [
    [-15, '+1'],
    [-1, '+15'],
    [1, 'I'],
    [5, 'V'],
  ]) {
    b.gear.main = { key: 'bs-main', level }
    assert.equal(snapshot(b).items[0].badge, badge)
  }
})

test('books and outfits use their equipped artwork and leave an empty back slot intact', () => {
  const b = templateBuild('empty')
  b.extras = {}
  for (const slot of ['book', 'outfit_armor']) {
    const item = equipmentFor(slot, b.cls)[0]
    const piece = { key: item.key, level: levelChoices(item, b.cls)[0] }
    b.extras[slot] = piece
    const card = snapshot(b)
    const art = pieceIcon(piece, b.cls)
    assert.equal(card.items.find((row) => row.slot === slot).id, art)
    assert.ok(screenshotSources(card).includes(gearItemUrl(art)))
    assert.ok(!screenshotSources(card).includes(emptySlotUrl(slot)))
    assert.ok(screenshotSources(card).includes(emptySlotUrl('back')))
    assert.equal(card.details.length,0)
    assert.deepEqual(screenshotSources(snapshot(b,{gear:false})), [])
  }
  for(const slot of ['outfit_helmet','outfit_gloves','outfit_shoes']){
    assert.ok(!screenshotSources(snapshot(b)).includes(emptySlotUrl(slot)))
  }
})

test('all built-in template and class previews resolve to bundled artwork', () => {
  const files = new Set()
  for (const template of Object.keys(templates)) {
    const reference = templateBuild(template)
    for (const cls of classNames) {
      const card = snapshot(withClass(reference, cls))
      for (const row of card.items) assert.ok(row.id, [template, cls, row.label].join(' · '))
      for (const path of screenshotSources(card)) files.add(path)
    }
  }
  for (const path of files) {
    assert.ok(path.startsWith('/gear/'), path)
    assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path)
  }
})

test('sparse reforge and Arena sockets retain their slot, label and exact image in the PNG model',async()=>{
  const {arenaIconId}=await import('../src/features/gear/solare.ts')
  const b=templateBuild('empty')
  const helmet=equipmentFor('helmet',b.cls).find(g=>g.name.startsWith('[AoS]'))
  b.gear.helmet={key:helmet.key,level:0,solare:[0,2]}
  b.gear.main={key:'sov-main',level:10,reforges:[5,20],reforgeSlots:[1,4]}
  const data=snapshot(b)
  const [main,armor]=data.details
  assert.deepEqual(main.children.map(r=>[r.socket,r.label]),[[1,'Reforge Stone - Critical Hit Rate'],[4,'HAN Reforge Stone - Critical Hit Extra Damage']])
  assert.deepEqual(armor.children,[{kind:'solare',socket:1,id:arenaIconId(2),label:'[AoS] HAN Combined Magic Crystal - Macalod'}])
  assert.ok(screenshotSources(data).includes(gearItemUrl(arenaIconId(2))))
})

test('Lifeskill exports separate skill gear and mastery bonuses from shared pieces without charging twice',async()=>{
  const {lifeOptions,lifeSkills}=await import('../src/features/gear/lifeBuilderItems.ts')
  const {equipLife}=await import('../src/features/gear/lifeBuilderModel.ts')
  const {emptyLifeGear}=await import('../src/features/gear/lifeGear.ts')
  const b={...templateBuild('empty'),kind:'life'}
  assert.deepEqual(snapshot(b).gear.life.masteries,[])
  const manos=lifeOptions('armor','Gathering').find(v=>v.name==="Manos Gatherer's Clothes")
  const ring=lifeOptions('ring1','Gathering').find(v=>v.name==='Preonne Ring')
  b.lifeGear=equipLife(equipLife(emptyLifeGear,'Gathering','armor',manos,20),'Gathering','ring1',ring,5)
  const data=snapshot(b)
  assert.equal(data.gear.life.masteries.length,5)
  assert.deepEqual(data.gear.life.masteries.map(r=>[r.value,r.exp]),Array(5).fill([510,40]))
  assert.deepEqual(data.gear.score,[])
  assert.equal(data.details.length,2)
  assert.match(screenshotDescription(data),/Gathering Mastery 510 · 40% EXP/)
  assert.match(screenshotDescription(data),/V Manos Gatherer's Clothes/)
  const variants={[manos.id+':20']:75000,[ring.id+':5']:15500}
  assert.equal(screenshotSilver(b,{variants,prices:{}}),'90,500')
  for(const skill of lifeSkills){
    const changed={...b,lifeGear:{...b.lifeGear,skill}}
    const selected=screenshotData(changed,calculate(changed),screenshotDefaults,undefined,['Fishing Mastery','Gathering Mastery'])
    assert.equal(selected.gear.life.masteries.length,2)
    assert.equal(selected.details.length,skill==='Gathering'?2:1)
    assert.equal(selected.gear.life.masteries[1].value,skill==='Gathering'?510:110)
    assert.equal(screenshotSilver(changed,{variants,prices:{}}),'90,500')
    for(const url of screenshotSources(selected))assert.ok(existsSync(new URL('../public'+url,import.meta.url)),url)
  }
})


test('mastery controls hide zeroes, sort by value and preserve the player’s selection order',async()=>{
  const {screenshotMasteries}=await import('../src/features/gear/screenshot.ts')
  const {lifeOptions}=await import('../src/features/gear/lifeBuilderItems.ts')
  const {equipLife}=await import('../src/features/gear/lifeBuilderModel.ts')
  const {emptyLifeGear}=await import('../src/features/gear/lifeGear.ts')
  const b={...templateBuild('empty'),kind:'life',extra:{fishingMastery:100,gatheringMastery:60}}
  const order=screenshotMasteries(b,calculate(b)).map(row=>row.name)
  assert.deepEqual(order,['Fishing','Gathering','Hoe','Lumbering Axe','Fluid Collector','Tanning Knife','Butcher Knife','Pickaxe'].map(s=>s+' Mastery'))
  const selected=['Hoe Mastery','Fishing Mastery']
  assert.deepEqual(screenshotData(b,calculate(b),screenshotDefaults,undefined,selected).gear.life.masteries.map(r=>r.name),selected)
  const slots=['armor','back','ring1','ring2','earring1','earring2','necklace','belt','alchemy_stone','orb','lumberingaxe','pickaxe','butcherknife']
  b.lifeGear=[...slots,'book','outfit_armor'].reverse().reduce((gear,slot)=>equipLife(gear,'Gathering',slot,lifeOptions(slot,'Gathering')[0],0),emptyLifeGear)
  const card=snapshot(b)
  assert.deepEqual(card.details.map(item=>item.slot),slots)
  for(const slot of ['outfit_armor','book'])assert.ok(card.items.some(item=>item.slot===slot))
})
