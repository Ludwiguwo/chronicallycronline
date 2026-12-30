import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from '@playwright/test'
import { build } from 'esbuild'

let compiled
// Run the actual local planner, including the guest library and its validator.
// The browser receives a bundled application and local art entirely in memory.
async function fixture(t) {
  const browser = await chromium.launch({ headless:true }).catch(error=>{
    if(!error.message.includes("Executable doesn't exist"))throw error
    t.skip('Playwright Chromium is not installed')
  })
  if(!browser)return
  t.after(()=>browser.close())
  const page=await browser.newPage({viewport:{width:1680,height:1100},reducedMotion:'reduce'})
  page.setDefaultTimeout(7500)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  compiled??=await build({
    stdin:{resolveDir:process.cwd(),loader:'tsx',contents:`
      import {createRoot} from 'react-dom/client'
      import {BrowserRouter} from 'react-router-dom'
      import {Tooltip} from 'radix-ui'
      import {Toaster} from 'sonner'
      import './src/styles/base.css'
      import './src/styles/shell.css'
      import {initialize} from './src/lib/state'
      import GearPlanner from './src/features/gear'
      initialize().then(()=>createRoot(document.querySelector('main')).render(
        <BrowserRouter><Tooltip.Provider><GearPlanner/><Toaster/></Tooltip.Provider></BrowserRouter>
      ))
    `},
    jsx:'automatic',bundle:true,write:false,minify:true,outdir:'out',
    loader:{'.woff2':'dataurl'},
    define:{'process.env.NODE_ENV':'"production"'},
  })
  const file=ext=>compiled.outputFiles.find(f=>f.path.endsWith(ext)).contents
  await page.route('**/*',async route=>{
    const req=route.request()
    const {origin,pathname}=new URL(req.url())
    if(origin==='https://planner.invalid'&&req.method()==='GET'){
      if(pathname.startsWith('/character/default'))return route.fulfill({
        contentType:'text/html',body:`<!doctype html><meta charset="utf-8">
        <link rel="stylesheet" href="/test.css"><div style="height:calc(var(--nav-height) + 1px)"></div>
        <main class="cc-main"></main><script src="/test.js"></script>`,
      })
      if(pathname==='/test.css')return route.fulfill({contentType:'text/css',body:Buffer.from(file('.css'))})
      if(pathname==='/test.js')return route.fulfill({contentType:'application/javascript',body:Buffer.from(file('.js'))})
      if(pathname==='/api/board/server-buffs')return route.fulfill({json:{entries:[],rows:[],items:[]}})
      if(pathname==='/api/session')return route.fulfill({json:{profile:null,discord:false}})
      if(pathname.startsWith('/api/market/'))return route.fulfill({json:{source:'Fixture',asOf:Date.now(),prices:{},data:[]}})
      if(/^\/gear\/(?:[\w-]+\/)?[\w-]+\.(svg|png|webp)$/.test(pathname)){
        return route.fulfill({path:'public'+pathname})
      }
    }
    errors.push(req.method()+' '+req.url())
    return route.abort()
  })
  await page.goto('https://planner.invalid/character/default')
  const button=(name)=>page.getByRole('button',{name,exact:typeof name==='string'})
  const option=(name)=>page.getByRole('option',{name,exact:true})
  const slot=key=>page.locator('.gp-life-card [data-slot="'+key+'"]')
  const skill=page.getByRole('combobox',{name:'Life skill',exact:true})
  const create=async()=>{
    await button('Create New Build').click()
    await button(/^Lifeskill/).click()
    await skill.waitFor()
  }
  const choose=async name=>{
    await skill.click()
    await option(name).click()
    assert.equal((await skill.innerText()).trim(),name)
  }
  const saved=()=>page.evaluate(()=>{
    const key=Object.keys(localStorage).find(key=>key.endsWith(':gear.builds.v1'))
    return JSON.parse(localStorage.getItem(key)).value
  })
  const active=async()=>{
    const {builds,active}=await saved()
    return builds.find(b=>b.id===active)
  }
  await create()
  return {page,errors,button,option,slot,skill,create,choose,saved,active}
}

const getLevel=(page,level)=>page.getByRole('radio',{name:'Enhancement level '+level,exact:true})
const tab=(page,name)=>page.getByRole('tab',{name,exact:true})
const search=(page,label)=>page.getByRole('dialog',{name:label+' choices'}).getByRole('combobox')

test('creating a Lifeskill build opens armor, supports filtering, key selection, stage previews and persistent skills',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,errors,option,button,skill,choose,slot,active}=app
  assert.equal(await skill.innerText(),'Gathering')
  assert.deepEqual(await page.locator('.gp-tabs button').evaluateAll(rows=>rows.map(b=>b.ariaLabel)),['Equipment','Crystals','Consumables'])
  assert.equal(await page.locator('.gp-life-tools button').count(),6)
  assert.equal(await page.getByRole('option').count(),6)
  await search(page,'armor').fill('Carta')
  assert.deepEqual(await page.getByRole('option').allTextContents(),["Carta Gatherer's Clothes"])
  await button('Clear search').click()
  await search(page,'armor').fill('manos')
  await page.keyboard.press('Enter')
  const pen=getLevel(page,'V')
  await pen.hover()
  const tooltip=page.getByRole('tooltip')
  await tooltip.waitFor()
  assert.match(await tooltip.innerText(),/Gathering Mastery:\s*\+395/)
  await pen.click()
  assert.equal(await pen.getAttribute('aria-checked'),'true')
  assert.equal((await active()).lifeGear.loadouts.Gathering.pieces.armor.level,20)
  assert.match(await page.locator('.gp-main-stats').innerText(),/DP\s*279/)
  assert.match(await page.locator('.gp-effects').first().innerText(),/Gathering Mastery\s*\+400/)
  assert.match(await slot('armor').getAttribute('aria-label'),/PEN Manos Gatherer's Clothes/)
  await slot('hoe').click()
  await option('Manos Hoe').click()
  await getLevel(page,'V').click()
  assert.match(await page.locator('.gp-life-equipment').innerText(),/Hoe Mastery\s*\+400/)
  await slot('ring1').click()
  await option('Preonne Ring').click()
  await getLevel(page,'I').click()
  await choose('Sailing')
  await option("Manos Sailor's Clothes").click()
  await getLevel(page,'V').click()
  assert.equal(await page.locator('.gp-life-tools button').count(),1)
  assert.equal(await slot('hoe').count(),0)
  assert.match(await slot('ring1').getAttribute('aria-label'),/PRI Preonne Ring/)
  await page.reload()
  await skill.waitFor()
  assert.equal(await skill.innerText(),'Sailing')
  await choose('Gathering')
  assert.match(await slot('armor').getAttribute('aria-label'),/PEN Manos Gatherer's Clothes/)
  assert.match(await slot('hoe').getAttribute('aria-label'),/PEN Manos Hoe/)
  await slot('hoe').click({button:'right'})
  assert.match(await slot('hoe').getAttribute('aria-label'),/Unequipped/)
  await slot('ring1').press('Delete')
  await choose('Sailing')
  assert.match(await slot('ring1').getAttribute('aria-label'),/Unequipped/)
  assert.match(await slot('armor').getAttribute('aria-label'),/PEN Manos Sailor's Clothes/)
  assert.deepEqual(errors,[])
})

test('copying a slot edits selected life builds only and leaves their chosen skill unchanged',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,create,choose,button,option,saved,errors}=app
  await create()
  await create()
  await choose('Fishing')
  await option("Manos Fisher's Clothes").click()
  await getLevel(page,'V').click()
  await button('Clone').click()
  const dialog=page.getByRole('dialog',{name:'Clone Armor'})
  await dialog.waitFor()
  assert.equal(await dialog.getByRole('checkbox').count(),2)
  assert.equal(await button('Clone (0)').isEnabled(),false)
  await button('Select all').click()
  assert.equal(await button('Clone (2)').isEnabled(),true)
  await button('Clear').click()
  await dialog.getByRole('checkbox',{name:'Build #2'}).click()
  await button('Clone (1)').click()
  await dialog.waitFor({state:'hidden'})
  const {builds}=await saved()
  assert.equal(builds[0].lifeGear,undefined)
  assert.equal(builds[1].lifeGear.skill,undefined)
  assert.equal(builds[2].lifeGear,undefined)
  assert.deepEqual(builds[1].lifeGear.loadouts.Fishing,builds[3].lifeGear.loadouts.Fishing)
  assert.equal(builds[1].lifeGear.loadouts.Fishing.pieces.armor.level,20)
  assert.deepEqual(errors,[])
})

test('hover previews the replacement item and both accessory sets without changing the saved build',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,slot,option,active,errors,button}=app
  const tooltip=page.getByRole('tooltip')
  await option("Silver Embroidered Gatherer's Clothes").hover()
  await tooltip.waitFor()
  assert.match(await tooltip.innerText(),/Evasion 11 \(\+33\)/)
  await slot('ring1').click()
  await option('Preonne Ring').click()
  const before=await active()
  await slot('ring2').click()
  await option('Preonne Ring').hover()
  await tooltip.waitFor()
  const content=await tooltip.innerText()
  assert.match(content,/DEC Preonne Ring/)
  assert.match(content,/Manos · 2-Set Effect/)
  assert.match(content,/Preonne · 4-Set Effect\s*2 \/ 4/)
  assert.deepEqual(await active(),before)
  await option('Preonne Ring').click()
  assert.equal(await page.locator('.gp-life-equipment .gp-threshold[data-active=true]').count(),2)
  await button('Remove ring 2').click()
  assert.match(await slot('ring2').getAttribute('aria-label'),/Unequipped/)
  await slot('alchemy_stone').click()
  await option("Khan's Heart: Life").click()
  await button("Shining Khan's Heart: Life").click()
  assert.match(await page.locator('.gp-life-equipment .gp-effects').innerText(),/Life EXP\s*\+30%/)
  assert.deepEqual(errors,[])
})

test('the life artifact editor previews a full recipe, counts equipped sockets and isolates each saved pair',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,slot,button,option,choose,active,errors}=app
  await slot('artifact1').click()
  await option("Sethra's Artifact - Gathering Mastery").click()
  await button('Pick Set').click()
  const modal=page.getByRole('dialog',{name:'Pick Lightstone Set'})
  await modal.getByText('Lifeskill',{exact:true}).click()
  assert.equal(await modal.getByRole('button',{name:/^Apply amplified/}).count(),82)
  assert.equal(await modal.getByRole('button',{name:/^Apply amplified/,disabled:true}).count(),82)
  await button('Apply original Hand of Manos').click()
  const set=page.locator('.gp-life-set-bonus')
  assert.match(await set.innerText(),/All Mastery\s*\+45/)
  assert.match(await set.innerText(),/Equip both artifacts/)
  const score=page.locator('.gp-build-row[data-active=true] .gp-life-scores')
  assert.equal(await score.innerText(),'20')
  await slot('artifact2').click()
  await option("Sethra's Artifact - Life Skill Mastery").click()
  assert.equal(await score.innerText(),'62')
  assert.doesNotMatch(await set.innerText(),/Equip both artifacts/)
  assert.deepEqual((await active()).stones,[0,0,0,0])
  await button(/^Lightstone 3 ·/).click()
  await search(page,'Lightstone 3').fill('haggler')
  await option('Lightstone of Flora: Haggler').click()
  assert.match(await page.locator('.gp-life-crystal-list').innerText(),/Bartering EXP\s*\+3%/)
  assert.equal(await set.count(),0)
  await button('Pick Set').click()
  await modal.getByText('Lifeskill',{exact:true}).click()
  await button('Apply original Choice & Focus: Gathering').click()
  assert.match(await set.innerText(),/Gathering EXP\s*\+41%/)
  assert.deepEqual((await active()).lifeGear.loadouts.Gathering.stones,[764011,764011,764001,766101])
  await choose('Fishing')
  assert.equal(await page.locator('.gp-life-card .gp-stone').count(),0)
  assert.equal(await page.locator('.gp-life-card .gp-lightstone-marks').count(),0)
  await choose('Gathering')
  assert.equal(await page.locator('.gp-life-card .gp-stone').count(),4)
  for (const name of ['artifact1','artifact2']) assert.equal(await slot(name).locator('.gp-lightstone-marks i').count(),2)
  await slot('artifact2').click({button:'right'})
  assert.equal((await active()).lifeGear.loadouts.Gathering.pieces.artifact2,undefined)
  await slot('artifact1').click()
  assert.match(await set.innerText(),/Equip both artifacts/)
  await button(/^Lightstone 2 ·/).click({button:'right'})
  assert.deepEqual((await active()).lifeGear.loadouts.Gathering.stones,[764011,0,764001,766101])
  await button('Remove artifact 1').click()
  assert.deepEqual((await active()).lifeGear.loadouts.Gathering.stones,[0,0,764001,766101])
  await page.locator('.gp-life-card .gp-stone').first().press('Delete')
  assert.deepEqual((await active()).lifeGear.loadouts.Gathering.stones,[0,0,0,766101])
  assert.equal(await slot('artifact2').locator('.gp-lightstone-marks i').getAttribute('data-socket'),'2')
  assert.deepEqual(errors,[])
})

test('crystal and consumable presets are shared across skills, and wheel clicks return to equipment',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,slot,choose,active,errors}=app
  for(const [name,skill] of [['Crystals','Cooking'],['Consumables','Alchemy']]){
    await tab(page,name).click()
    await page.getByRole('radio',{name:'Example Preset'}).click()
    if(name==='Crystals'){
      await page.getByText('No Crystals',{exact:true}).first().waitFor()
      await page.locator('.gl-current').getByRole('button',{name:'Edit',exact:true}).click()
      await page.getByRole('combobox',{name:'Apply crystal preset'}).click()
      await page.getByRole('option',{name:'Life mastery',exact:true}).click()
      await page.getByRole('button',{name:'Save & equip',exact:true}).click()
    }
    await choose(skill)
    assert.equal(await tab(page,name).getAttribute('aria-selected'),'true')
  }
  const b=await active()
  assert.ok(b.crystals.some(Boolean))
  assert.ok(b.session.ids.length>0)
  await slot('flask').click()
  assert.equal(await tab(page,'Equipment').getAttribute('aria-selected'),'true')
  await choose('Bartering')
  assert.equal(await page.locator('.gp-life-tools button').count(),0)
  await page.getByText('No matches',{exact:true}).waitFor()
  await choose('Fishing')
  await slot('hapoon').click()
  await page.getByText('No matches',{exact:true}).waitFor()
  assert.deepEqual((await active()).crystals,b.crystals)
  assert.deepEqual((await active()).session,b.session)
  assert.deepEqual(errors,[])
})

test('the life gear utility follows the builder’s active skill and keeps the orb and manual bonuses in sync',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,choose,slot,button,option,errors,active}=app
  await choose('Fishing')
  await option("Manos Fisher's Clothes").click()
  await getLevel(page,'V').click()
  await page.goto('https://planner.invalid/character/default/life-gear')
  await page.getByRole('heading',{name:'Fishing loadout'}).waitFor()
  const totals=page.locator('.gear-utility-totals')
  assert.match(await totals.innerText(),/Fishing mastery\s*400/)
  await button('Equip +15 orb').click()
  assert.match(await totals.innerText(),/Fishing EXP bonus\s*\+130%/)
  await page.getByRole('combobox',{name:'Fishing clothes',exact:true}).click()
  await option("Manos Fisher's Clothes").click()
  await page.getByText(/This manual entry is inactive/).waitFor()
  assert.match(await totals.innerText(),/Fishing mastery\s*400/)
  await choose('Trading')
  assert.match(await totals.innerText(),/Trading mastery\s*0/)
  await choose('Sailing')
  await page.getByRole('spinbutton',{name:'Base mastery'}).fill('150')
  assert.match(await totals.innerText(),/Sailing mastery\s*150/)
  assert.equal((await active()).life[9],150)
  await page.getByRole('link',{name:'Edit equipment'}).click()
  assert.match(await slot('orb').getAttribute('aria-label'),/\+15 Evergreen Orb/)
  assert.equal(await page.locator('.gp-life-skill').innerText(),'Sailing')
  await choose('Fishing')
  assert.match(await slot('armor').getAttribute('aria-label'),/PEN Manos Fisher's Clothes/)
  assert.deepEqual(errors,[])
})

test('the desktop wheel, selector and picker remain inside their columns at practical desktop sizes',async t=>{
  const app=await fixture(t)
  if(!app)return
  const {page,errors}=app
  await page.evaluate(()=>document.fonts.ready)
  for(const [width,height] of [[1680,1100],[1440,900],[1366,768],[1280,800],[1024,768]]){
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))))
    const geometry=await page.evaluate(()=>{
      const box=sel=>document.querySelector(sel).getBoundingClientRect()
      const left=box('.gp-life-card'),center=box('.gp-center'),skill=box('.gp-life-skill')
      const picker=box('.gp-life-picker'),tools=box('.gp-life-tools')
      const cells=[...document.querySelectorAll('.gp-life-card .gp-slot')].map(e=>e.getBoundingClientRect())
      return {
        scrollWidth:document.documentElement.scrollWidth,
        size:[Math.round(left.width),Math.round(left.height)],
        inside:cells.every(r=>r.left>=left.left&&r.right<=left.right&&r.bottom<=left.bottom&&r.width>30),
        outsideSkill:cells.every(r=>r.right<=skill.left||r.left>=skill.right||r.bottom<=skill.top||r.top>=skill.bottom),
        tools:tools.bottom<=left.bottom,
        separated:left.right<center.left&&picker.left>=center.left&&picker.right<=center.right,
        broken:[...document.querySelectorAll('.gp-life-card img,.gp-select-content img')].filter(img=>img.complete&&!img.naturalWidth).map(img=>img.src)
      }
    })
    assert.equal(geometry.scrollWidth,width)
    assert.equal(geometry.inside,true,'wheel cells at '+width)
    assert.equal(geometry.outsideSkill,true,'selector at '+width)
    assert.equal(geometry.tools,true)
    assert.equal(geometry.separated,true)
    assert.deepEqual(geometry.broken,[])
    if(width===1680)assert.deepEqual(geometry.size,[407,498])
    if(width===1280)assert.deepEqual(geometry.size,[332,420])
  }
  assert.deepEqual(errors,[])
})
