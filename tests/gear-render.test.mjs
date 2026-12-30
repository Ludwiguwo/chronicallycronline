import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { prerender } from 'react-dom/static'
import { MemoryRouter } from 'react-router-dom'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    if (url.endsWith('.css'))
      return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { default: Planner } = await import('../src/features/gear/index.tsx')
const { default: AddonsPage } = await import('../src/features/gear/AddonsPage.tsx')
const { SkillPickerContent } = await import('../src/features/gear/SkillPicker.tsx')
const { Planner: GearContext } = await import('../src/features/gear/shared.tsx')
const { compareStats } = await import('../src/features/gear/ComparisonPage.tsx')
const { templateBuild, calculate } = await import('../src/features/gear/build.ts')
after(() => css.deregister())

async function render(path) {
  const { prelude } = await prerender(h(MemoryRouter, { initialEntries: [path] }, h(Planner)))
  // Prerender waits for the lazy routes and separates adjacent text nodes.
  const html = (await new Response(prelude).text()).replaceAll('<!-- -->', '')
  assert.ok(!/NaN|undefined|(?<!of )Infinity|Recover gear builds/.test(html), path)
  assert.equal(html.match(/<h1\b/g)?.length, 1, path)
  for (const label of path.startsWith('/character') ? ['Active build','Gear tools','Gear Builder','Character Info','Gear Optimizer','Screenshot it','Share','Import'] : [
    'Active build',
    'Class',
    'Specialization',
    'Character level',
    'Gear tools',
    'New build',
    'Share',
    'Import',
  ]) {
    assert.ok(html.includes(label), path + ' missing ' + label)
  }
  return html
}
test('character and analysis routes render their own views on a direct visit', async () => {
  const checks = {
    '': 'Gear planner',
    '/default': 'Main weapon',
    '/default/character-info': 'Life skill mastery',
    '/default/journals': 'Family rewards',
    '/default/skill-passives': 'Guild fame',
    '/default/treasures': 'Treasure tracker',
    '/default/upgrade-path': 'Enhancement route',
    '/default/gear-optimizer': 'Suggested changes',
    '/default/compare/stats': 'Include enabled buffs',
    '/default/compare/silver': 'Includes estimated exchange, enhancement and reform costs.',
    '/default/compare/pve-damage': 'Monster target',
    '/default/compare/pvp-damage': 'Defender',
    '/default/pve/caps': 'Monster zones',
    '/default/brackets': 'Current loadout',
    '/default/life-gear': 'Evergreen Orb',
    '/default/horse-gear': 'Horse equipment',
    '/default/ship-gear': 'Ship loadout',
    '/default/silver-efficiency': 'Lowest silver per point',
    '/default/node-war': 'September 3, 2026',
  }
  for (const [suffix, token] of Object.entries(checks)) {
    const path = '/character' + suffix
    assert.ok((await render(path)).includes(token), path + ' missing ' + token)
  }
})
test('artifact catalogs, crystal, consumable and skill planners share build navigation', async () => {
  for (const [path, token] of Object.entries({
    '/artifacts/combat/lightstone/sets': 'Prayer for Victory',
    '/artifacts/combat/artifact': 'Dehkia',
    '/artifacts/combat/lightstone': 'Lightstone of Fire',
    '/artifacts/lifeskill/lightstone/sets': 'Life',
    '/artifacts/lifeskill/artifact': 'Sethra',
    '/artifacts/lifeskill/lightstone': 'Lightstone of Flora',
    '/crystal-planner/user': 'Crystal slots',
    '/consumable-planner/user': 'Shopping list',
    '/skill-addon-planner/user/': 'Tier lookup',
  })) {
    assert.ok((await render(path)).includes(token), path + ' missing ' + token)
  }
})
test('compare rows line up across templates and use calculated brackets', () => {
  const baseline = compareStats(templateBuild('empty'))
  for (const id of ['season', 'blackstar', 'sovereign', 'life']) {
    const b = templateBuild(id)
    const rows = compareStats(b)
    const s = calculate(b)
    assert.deepEqual(
      rows.map(([label, , unit]) => [label, unit]),
      baseline.map(([label, , unit]) => [label, unit]),
    )
    assert.deepEqual(
      rows.slice(0, 10).map(([, value]) => value),
      [s.ap, s.aap, s.dp, s.score, s.bonus, s.monsterBracket, s.pve, s.pvp, s.dr, s.dpRate],
    )
  }
})

test('PNG download lays out two complete columns and leaves personal data off the card', async (t) => {
  const { exportImage } = await import('../src/features/gear/imageCard.ts')
  const { slotNames } = await import('../src/features/gear/equipment.ts')
  const snapshot = templateBuild('blackstar', 'id', 'Market & PvE')
  snapshot.character = 'Private character'
  snapshot.notes = 'Private family notes'
  const boxes = [],
    labels = [],
    icons = []
  const ctx = {
    scale() {},
    measureText(text) {
      return { width: text.length * 7 }
    },
    fillRect(...rect) {
      boxes.push(rect)
    },
    fillText(...label) {
      labels.push(label)
    },
    drawImage(img, ...rect) {
      icons.push([img.src, ...rect])
    },
  }
  const canvas = {
    getContext() {
      return ctx
    },
    toBlob(resolve, type) {
      resolve(new Blob(['test'], { type }))
    },
  }
  let saved = ''
  const link = {
    click() {
      saved = link.download
    },
    remove() {},
  }
  const before = { Image: globalThis.Image, document: globalThis.document }
  t.after(() => {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
  t.mock.timers.enable({ apis: ['setTimeout'] })
  globalThis.Image = class {
    set src(value) {
      this.url = value
      this.onload()
    }
    get src() {
      return this.url
    }
  }
  globalThis.document = {
    createElement(tag) {
      return tag === 'canvas' ? canvas : link
    },
    body: { append() {} },
  }
  await exportImage(snapshot)
  t.mock.timers.tick(2500)
  assert.equal(saved, 'market-pve.png')
  assert.deepEqual([canvas.width, canvas.height], [2160, 1544])
  assert.equal(icons.length, 15)
  assert.ok(labels.every(([label]) => !label.includes('Private')))
  const slots = boxes.slice(1)
  assert.equal(slots.length, 14)
  assert.equal(new Set(slots.map(([x, y]) => x + ':' + y)).size, 14)
  assert.deepEqual([...new Set(slots.map(([x]) => x))], [32, 552])
  for (const [i, [x, y, w, h]] of slots.entries()) {
    assert.ok(x >= 0 && x + w <= canvas.width / 2 && y > 170 && y + h < 650, Object.values(slotNames)[i])
    assert.ok(
      labels.some(
        ([text, left, top]) =>
          text === Object.values(slotNames)[i] && left > x && left < x + w && top > y && top < y + h,
      ),
    )
  }
})
test('hunting templates, material provenance and preset settings render in the live route tree', async (t) => {
  const { setSaved } = await import('../src/lib/state.ts')
  const { initialLibrary } = await import('../src/features/gear/build.ts')
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } })
  t.after(() => {
    setSaved('gear.builds.v1', initialLibrary)
    setSaved('enhance.prices.EU', {})
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete globalThis.localStorage
  })
  const load = (b) => setSaved('gear.builds.v1', { active: b.id, builds: [b] })
  for (const key of ['hunting', 'sniper']) {
    const b = templateBuild(key)
    load(b)
    const page = await render('/character/default')
    assert.match(page, /Hunting weapon/)
    assert.match(page, /Extra items from butchering/)
    assert.match(page, /mastery-brackets\/hunting/)
    assert.equal(page.includes('Matchlock reload speed'), key === 'hunting')
    assert.equal(page.includes('Marni Sniper Rifle'), key === 'sniper')
    const opt = await render('/character/default/gear-optimizer')
    assert.match(opt, /Current hunting mastery/)
    assert.match(opt, /Optimize preset/)
    assert.match(opt, /Individual changes/)
    assert.match(opt, /Fill empty slots only/)
  }
  const b = templateBuild('sovereign')
  load(b)
  setSaved('enhance.prices.EU', { primordial: 472017, cron: 0 })
  const page = await render('/character/default/brackets')
  assert.match(page, /Current loadout/)
  assert.match(page, /Full brackets/)
  assert.match(page, /One enhancement attempt/)
  assert.match(page, /Shared price/)
  assert.match(page, /472,017/)
})

test('optimizer review exposes target deltas, changed slots, purchase estimates and explicit actions', async () => {
  const { Planner: Context } = await import('../src/features/gear/shared.tsx')
  const { LoadoutReview } = await import('../src/features/gear/PresetOptimizer.tsx')
  const { standardSearch, searchLoadout } = await import('../src/features/gear/optimizeLoadout.ts')
  const { defaultTarget } = await import('../src/features/gear/combat.ts')
  const b = templateBuild('sovereign')
  const value = { b, summary: calculate(b), library: { active: b.id, builds: [b] } }
  const options = { ...standardSearch, categories: ['Reforge stones'], han: true },
    target = defaultTarget()
  const run = searchLoadout(b, target, options)
  let step
  do step = run.next()
  while (!step.done)
  const html = renderToStaticMarkup(
    h(MemoryRouter, null, h(Context.Provider, { value }, h(LoadoutReview, { result: step.value, t: target, options }))),
  )
  for (const text of [
    'AP before cap',
    'Effective AP',
    'Change',
    'Slot changes',
    'Reforge stones',
    'HAN',
    'Estimate purchases',
    'Save as copy',
    'Apply preset',
    'Export preset',
  ])
    assert.ok(html.includes(text), text)
  assert.doesNotMatch(html, /NaN|undefined/)
})

test('utility routes restore selected gear, custom limits, skill exceptions and persisted zone favorites', async (t) => {
  const { setSaved } = await import('../src/lib/state.ts')
  const { initialLibrary } = await import('../src/features/gear/build.ts')
  const { defaultTarget } = await import('../src/features/gear/combat.ts')
  const { equipSet } = await import('../src/features/gear/vehicles.ts')
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } })
  t.after(() => {
    setSaved('gear.builds.v1', initialLibrary)
    setSaved('gear.target.pve', defaultTarget())
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete globalThis.localStorage
  })
  const b = templateBuild('season')
  b.lifeGear = {
    orb: 15,
    claw: true,
    knots: ['Hunting', 'Alchemy'],
    separate: true,
    pairs: { Gathering: { artifacts: ['sethra', 'sethra-Gathering'], stones: [764002, 764002, 764002, 766101] } },
    tools: { 'Gathering.clothes': { id: 705517, level: 19, mastery: 215 } },
  }
  b.horse = { base: { speed: 141 }, parts: equipSet('Earth', 10) }
  b.ship = { hull: 'Valor', layouts: { Valor: { base: { speed: 106 }, parts: equipSet("Falasi's", 10, 'Valor') } } }
  b.nodeWar = { totals: { hp: 7600 }, limits: { hp: 6800 }, skills: { hp: 250 } }
  setSaved('gear.builds.v1', { active: b.id, builds: [b] })
  setSaved('gear.target.pve', { ...defaultTarget(), favorites: ['Honglim Base'] })
  const life = await render('/character/default/life-gear')
  assert.match(life, /Maximum stage/)
  assert.match(life, /2 \/ 6 active/)
  assert.match(life, /Gathering clothes mastery/)
  assert.match(life, /Hand of Manos/)
  assert.match(life, /Gathering lightstone 4/)
  assert.match(await render('/artifacts/lifeskill/lightstone/sets'), /Separate life artifacts are active/)
  assert.match(await render('/character/default/horse-gear'), /Earth’s Roar/)
  assert.match(await render('/character/default/ship-gear'), /Full \+10 Falasi reference/)
  const node = await render('/character/default/node-war')
  assert.match(node, /Custom limits/)
  assert.match(node, /7,050/)
  assert.match(node, /800 over/)
  const caps = await render('/character/default/pve/caps')
  assert.match(caps, /Favorites \(1\)/)
  assert.match(caps, /aria-label="Favorite Honglim Base" aria-pressed="true"/)
  assert.match(await render('/character/default/treasures'), /Atanis’s Shining Bowl/)
})
test('skill planner links class notes, keeps row controls, and exposes historical timing evidence', async () => {
  const page = await render('/skill-addon-planner/user')
  for (let i = 1; i <= 6; i++) {
    for (const label of [
      'Find skill ' + i,
      'Suggestions for skill ' + i,
      'Skill ' + i + ' name',
      'Skill ' + i + ' effect 1',
      'Skill ' + i + ' effect 2',
      'Tier for skill ' + i,
      'Move skill ' + i,
      'Clear skill ' + i,
    ])
      assert.ok(page.includes('aria-label="' + label + '"'), label)
  }
  const b = templateBuild('empty', 'id')
  b.cls = 'Dark Knight'
  b.spec = 'Awakening'
  b.addons[0] = { skill: 'Flow: Spirit Blaze', tier: 2, effects: ['speed', 'dr'], note: 'Use once' }
  b.addons[1] = { skill: 'Custom attack', tier: 1, effects: ['monster', 'mp'], note: '' }
  const markup = () =>
    renderToStaticMarkup(
      h(MemoryRouter, {}, h(GearContext.Provider, { value: { b, library: { builds: [b] } } }, h(AddonsPage))),
    )
  const awake = markup()
  for (const part of [
    'href="/patch-notes/dark-knight"',
    '5s cooldown',
    'Est. tier 1',
    'Use tier 1 for skill 1',
    '_boardNo=5753',
    '12s · Tier 2',
    '15s · Tier 2',
    'Custom name',
    'Legacy effect',
    '_boardNo=7955',
    'Use once',
  ])
    assert.ok(awake.includes(part), part)
  b.spec = 'Succession'
  const succ = markup()
  assert.match(succ, /Different specialization/)
  assert.doesNotMatch(succ, /Use tier 1 for skill 1/)
  assert.equal(b.addons[0].skill, 'Flow: Spirit Blaze')
  assert.equal(b.addons[0].tier, 2)
  b.cls = 'Berserker'
  b.addons[0].skill = 'Prime: Fearsome Tyrant'
  assert.match(markup(), /Tier 2 if reusable, else 3/)
  b.cls = 'Valkyrie'
  b.addons[0].skill = 'Prime: Sword of Judgment'
  assert.match(markup(), /6s cooldown · Tier 2/)
})

test('skill search lists active choices, prevents reusing another slot and offers a custom fallback', () => {
  const b = templateBuild('empty', 'id')
  b.cls = 'Lahn'
  b.spec = 'Awakening'
  b.addons[1].skill = 'Eradication III'
  b.addons[2].skill = 'Personal move'
  const picker = (initialQuery, index = 0) =>
    renderToStaticMarkup(
      h(
        GearContext.Provider,
        { value: { b } },
        h(SkillPickerContent, { index, initialQuery, onPick: () => {}, close: () => {} }),
      ),
    )
  const list = picker('')
  for (const name of [
    'Search skills',
    'Timing available',
    'All styles',
    'Deadly Dance',
    'Eradication',
    '5s cooldown · Tier 1',
    'In slot 2',
  ])
    assert.ok(list.includes(name), name)
  assert.match(list, /aria-disabled="true"/)
  assert.doesNotMatch(list, /Prime: Bleeding Hearts/)
  assert.doesNotMatch(picker('eradication', 1), /In slot 2/)
  assert.match(picker('Prime Bleeding Hearts'), /Show matches/)
  assert.match(picker('A custom move'), /Use custom name/)
  assert.doesNotMatch(picker('Personal move'), /Use custom name/)
  b.cls = 'Shai'
  assert.match(picker('twirl'), /Twirl-Three/)
  assert.doesNotMatch(picker(''), /All styles|Timing available/)
})
