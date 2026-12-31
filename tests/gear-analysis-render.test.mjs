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
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { default: Planner } = await import('../src/features/gear/index.tsx')
const { removeSlot } = await import('../src/features/gear/ComparisonWorkspace.tsx')
const { CostRows, SourceRows } = await import('../src/features/gear/ComparisonPage.tsx')
const { buffIconUrl } = await import('../src/features/gear/loadoutArtwork.ts')
const { gearItemUrl } = await import('../src/features/gear/itemArtwork.ts')
const { pieceIcon } = await import('../src/features/gear/equipment.ts')
const { initialLibrary, templateBuild } = await import('../src/features/gear/build.ts')
const { initialTarget } = await import('../src/features/gear/combat.ts')
const { setSaved } = await import('../src/lib/state.ts')
after(() => css.deregister())

async function render(view) {
  const { prelude } = await prerender(h(MemoryRouter, { initialEntries: ['/character/default/' + view] }, h(Planner)))
  // Prerender waits for the lazy routes and separates adjacent text nodes.
  const html = (await new Response(prelude).text()).replaceAll('<!-- -->', '')
  assert.ok(!/NaN|undefined|(?<!of )Infinity|Recover gear builds/.test(html), view)
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1, view)
  return html
}
function includes(html, labels) {
  for (const label of labels) assert.ok(html.includes(label), 'Missing ' + label)
}
function saved(t) {
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem() {} } })
  t.after(() => {
    setSaved('gear.builds.v1', initialLibrary)
    setSaved('gear.target.pve', initialTarget())
    setSaved('enhance.prices.EU', {})
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else delete globalThis.localStorage
  })
}
test('all four comparison routes expose two wheels and comparison controls, including when both are blank', async () => {
  const routes = {
    stats: ['Include enabled buffs', 'Differences only', 'Compare an example', 'Equipment', 'Sources', 'Find a stat'],
    silver: ['Include enhancement estimates', 'Total cost', 'Caphras amount', 'Buffs / hour', 'Silver by category'],
    'pve-damage': [
      'Monster target',
      'Monster zone',
      'Critical Hit Chance',
      'Additional DR Debuff',
      'Left Additional AP',
      'Right Back Attack Rate',
      'Try +1,000 vs +1,050 AP',
      'Honglim Base',
      'Too low AP',
    ],
    'pvp-damage': [
      'Attacker',
      'Defender',
      '100%',
      '164.26',
      'Health Points',
      'placeholder="421"',
      'placeholder="307"',
      'Skill Modifier %',
      'Skill PvP Modifier %',
      'Combat Modifier',
      'Reset to build stats',
    ],
  }
  for (const [suffix, labels] of Object.entries(routes)) {
    const page = await render('compare/' + suffix)
    includes(page, [
      'Change character',
      'Compare with build',
      'Compare a shared build',
      'Save as copy',
      'Revert comparison',
      'Linked',
      ...labels,
    ])
    assert.equal((page.match(/aria-label="Equipment slots"/g) ?? []).length, 2)
    assert.equal((page.match(/aria-label="Build stats"/g) ?? []).length, 2)
    assert.equal((page.match(/aria-label="Stat Display Settings"/g) ?? []).length, 2)
    assert.equal((page.match(/aria-label="Create New Build"/g) ?? []).length, 1)
    assert.equal((page.match(/aria-label="Edit consumables · /g) ?? []).length, 2)
    assert.equal((page.match(/aria-label="Edit skill add-ons · /g) ?? []).length, 2)
  }
})
test('caps and PvE direct links leave saved favorites and the existing target intact during preview', async (t) => {
  saved(t)
  setSaved('gear.target.pve', { ...initialTarget(), favorites: ['Honglim Base'] })
  const caps = await render('pve/caps')
  includes(caps, [
    'Monster zones',
    'Monster zone',
    'Favorites (1)',
    'aria-label="Favorite Honglim Base" aria-pressed="true"',
    'Initial 2%',
    'AP softcap',
    'enter extra AP to test zone limits',
    'AP too low',
    'Achieved',
    'Doable',
    '/gear/zones/44266_d.webp',
    '/gear/zones/edania.png',
  ])
  const preview = await render('pve/caps?zone=Event%20Horizon')
  includes(preview, [
    'Exit preview',
    'Save target',
    'Event Horizon',
    'Short by',
    'No verified AP limit',
    'Compare with this target',
    '/character/default/compare/pve-damage?zone=Event%20Horizon',
  ])
  const pve = await render('compare/pve-damage?zone=Event%20Horizon')
  includes(pve, [
    'Exit preview',
    'Save target',
    'Event Horizon',
    'Monster zone',
    'aria-label="Favorite Honglim Base" aria-pressed="true"',
  ])
  assert.ok(!(await render('pve/caps')).includes('Exit preview'))
  assert.ok(!(await render('pve/caps?zone=Honglim%20Base')).includes('Exit preview'))
})
test('blank upgrades, brackets and optimizer each have useful actions with no prefilled gear', async () => {
  const path = await render('upgrade-path')
  includes(path, [
    'Enhancement route',
    'Target stats',
    'Use next brackets',
    'Fill empty slots with starter gear',
    'Hyperboost',
    'Jordine',
    'Markthanan',
    'Aal',
    'Save projected build',
    'Sovereign Shield',
    '136.5',
    '186.5',
    'Next level by slot',
    'Apply through 2',
  ])
  const brackets = await render('brackets')
  includes(brackets, [
    'Current loadout',
    'Full brackets',
    'Bracket type',
    'Your AP',
    'Goal',
    'Show current bracket',
    'Bonus Diff.',
    'Total Attack AP',
    'Set goal to 499 AP',
  ])
  const optimizer = await render('gear-optimizer')
  includes(optimizer, [
    'Silver per AP',
    'Advanced',
    'Grind spots',
    'AP against monsters',
    'Total AP',
    'Upgrade filters',
    'Suggested changes',
  ])
  includes(await render('gear-optimizer?view=advanced'), [
    'Suggested changes',
    'Optimize preset',
    'Individual changes',
    'Keep sheet AP, total AP and DP',
    'Fill empty slots only',
    'You can optimize a blank build now',
    'Optimization target',
    'Monster zone',
    'Reforge stones',
  ])
})
test('brackets preserve price provenance and comparison wheels render the exact active class weapon artwork', async (t) => {
  saved(t)
  const b = templateBuild('sovereign')
  setSaved('gear.builds.v1', { active: b.id, builds: [b] })
  setSaved('enhance.prices.EU', { primordial: 472017, cron: 0 })
  includes(await render('brackets'), ['One enhancement attempt', 'Shared price', '472,017'])
  const icon = gearItemUrl(pieceIcon(b.gear.main, b.cls))
  assert.ok(!(await render('compare/pve-damage')).includes('Try +1,000 vs +1,050 AP'))
  assert.ok(!(await render('pve/caps')).includes('enter extra AP to test zone limits'))
  for (const view of [
    'compare/stats',
    'compare/silver',
    'compare/pve-damage',
    'compare/pvp-damage',
    'upgrade-path',
    'gear-optimizer',
    'pve/caps',
  ])
    includes(await render(view), [icon])
})
test('both enhancement panels link to +1 from base, and the upgrade table labels the matching stage', async (t) => {
  saved(t)
  const b = templateBuild('empty')
  b.gear.awake = { key: 'tv-awake', level: 0 }
  setSaved('gear.builds.v1', { active: b.id, builds: [b] })
  for (const view of ['brackets', 'upgrade-path']) {
    const page = await render(view)
    includes(page, ['One enhancement attempt', '/enhancing-simulator?gear=tuvala-weapon-1&amp;target=-14'])
    if (view === 'upgrade-path') {
      // The public bracket replaces Tuvala with a starter. A custom goal
      // follows the equipped weapon through every intermediate + level.
      includes(page, ['Hyperboost', 'Sovereign Greatsword', 'Tuvala Greatsword'])
      includes(await render('upgrade-path?ap=350&dp=427'), ['Base → +1', '+15 → PRI'])
    }
  }
})
test('the sources view searches item names inside the totals and filters identical values', () => {
  const first = templateBuild('empty')
  const second = templateBuild('sovereign')
  const detail = (build, query) =>
    renderToStaticMarkup(h(SourceRows, { first, second: build, query, only: true, reset() {} }))
  includes(detail(second, 'Simple Cron Meal'), [
    'Sources for Monster AP',
    'Sources for Monster AAP',
    'Offense (Succession)',
  ])
  includes(detail({ ...second, buffsOn: false }, 'Simple Cron Meal'), ['No matching differences'])
  includes(detail(first, ''), ['No matching differences'])
})
test('the silver worksheet shows bound icons, exact market links and searchable hourly charges', () => {
  const first = templateBuild('empty')
  const second = templateBuild('empty')
  first.session.ids = [9692, -1]
  first.session.prices = { 9692: 220 }
  second.session.ids = [9691]
  const book = { prices: { 9691: 150 }, variants: {} }
  const view = (query) =>
    renderToStaticMarkup(h(MemoryRouter, null, h(CostRows, { first, second, only: true, query, reset() {}, book })))
  const costs = view('')
  includes(costs, [
    'Consumables per hour',
    buffIconUrl(-1),
    gearItemUrl(9692),
    '/market/item/9692/0',
    'Build override · 220 per 120 min',
    'Unpriced',
  ])
  assert.ok(!costs.includes('/market/item/-1/0'))
  const meal = view('Simple Cron Meal')
  includes(meal, ['/market/item/9692/0', '/market/item/9691/0'])
  assert.ok(!meal.includes(buffIconUrl(-1)))
})
test('removing an item on a draft preserves the source and dormant lightstones', () => {
  const b = templateBuild('sovereign')
  b.extras = { book: { key: 'example', level: 0 } }
  const before = structuredClone(b)
  assert.equal(removeSlot(b, 'main').gear.main, undefined)
  assert.deepEqual(removeSlot(b, 'book').extras, {})
  const draft = { ...b, ...removeSlot(b, 'artifact2') }
  assert.equal(draft.artifacts[1], '')
  assert.deepEqual(draft.stones, b.stones)
  assert.deepEqual(b, before)
})
