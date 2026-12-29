import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import 'tsx/esm'

// Styles are handled by Vite. Render actual route components with their real
// hooks and Radix primitives, without requiring a second development server.
const css = registerHooks({
  load(url, context, next) {
    if (url.endsWith('/enhance.css')) return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { default: Enhance } = await import('../src/features/enhance/index.tsx')
const { gear } = await import('../src/features/enhance/gear.ts')
const { setSaved } = await import('../src/lib/state.ts')
css.deregister()

function render(path) {
  const page = renderToStaticMarkup(h(MemoryRouter, { initialEntries: [path] }, h(Enhance)))
  assert.doesNotMatch(page, /NaN|undefined|Infinity/)
  assert.equal(page.match(/<h1>/g)?.length, 1)
  return page
}

test('enhancing tools render directly and imported choices stay in preview', () => {
  assert.match(render('/enhancing-simulator'), /Enhancing Simulator/)
  assert.match(render('/enhancing-simulator?gear=sovereign-1&target=10'), /Previewing a linked setup/)
  assert.match(render('/enhancing-simulator?stack=300'), /\+300 stack/)
  assert.match(render('/enhancing-simulator?tool=failstack-optimizer'), /Failstack Optimizer/)
  assert.match(render('/enhancing-simulator/failstack-optimizer'), /Failstack Optimizer/)
  assert.match(render('/enhancing-simulator/dark-hunger'), /Origin of Dark Hunger/)
  assert.match(render('/enhancing-simulator?tool=dark-hunger'), /Origin of Dark Hunger/)
  assert.match(render('/enhancing-simulator?gear=__proto__&target=bad'), /Enhancing Simulator/)
})
test('each family can open a simulation with the last supported tier', () => {
  for (const piece of gear.filter((g) => g.part === 0)) {
    const page = render('/enhancing-simulator?gear=' + piece.id + '&target=' + piece.steps.at(-1).target)
    assert.match(page, /Enhance once/)
  }
})
test('the reference pages render complete tables and handle base mastery routes', () => {
  const count = (path) => (render(path).match(/<tr/g) ?? []).length
  assert.equal(count('/caphras-calculator'), 21)
  assert.equal(count('/cron-stones-cost'), gear.length + 1)
  assert.ok(count('/brackets') > 60)
  for (const skill of [
    '',
    'gathering',
    'fishing',
    'cooking',
    'alchemy',
    'processing',
    'hunting',
    'sailing',
    'training',
    'unknown',
  ]) {
    assert.equal(count('/mastery-brackets/' + skill), skill === 'processing' ? 77 : 62)
  }
})

test('Tuvala safe and manually protected tiers render appropriate controls', () => {
  assert.match(render('/enhancing-simulator?gear=tuvala-weapon-0&target=-14'), /Safe enhancement/)
  assert.match(render('/enhancing-simulator?gear=tuvala-armor-0&target=1'), /20 durability used/)
  assert.match(render('/enhancing-simulator?gear=tuvala-armor-0&target=5'), /Cron count from tooltip/)
  assert.match(render('/enhancing-simulator?gear=tuvala-armor-0&target=10'), /355 per attempt/)
})

test('only supported and protectable targets enter a linked Cron plan', () => {
  assert.match(
    render('/enhancing-simulator?gear=sovereign-1&target=10'),
    /href="\/cron-stones-cost\?gear=sovereign-1&amp;target=10"/,
  )
  const plan = render('/cron-stones-cost?gear=sovereign-1&target=10')
  assert.match(plan, /Previewing a linked upgrade/)
  assert.match(plan, /href="\/enhancing-simulator\?gear=sovereign-1&amp;target=10"/)
  assert.match(plan, /3,920 per attempt/)
  for (const params of ['gear=missing&target=5', 'gear=tuvala-armor-1&target=', 'gear=boss-0&target=6', 'stack=-2']) {
    assert.doesNotMatch(render('/enhancing-simulator?' + params), /Previewing/)
    assert.doesNotMatch(render('/cron-stones-cost?' + params), /Previewing/)
  }
  assert.doesNotMatch(render('/cron-stones-cost?gear=sovereign-1&target=1'), /Previewing/)
})

test('Tuvala tooltip counts are shared by both tools and stay isolated by item and tier', () => {
  const query = '?gear=tuvala-armor-1&target=5'
  assert.match(render('/cron-stones-cost' + query), /Enter a Cron count/)
  setSaved('enhance.tooltipCrons', { 'tuvala-armor-1:5': 152 })
  try {
    assert.match(render('/cron-stones-cost' + query), /152 per attempt/)
    assert.match(render('/enhancing-simulator' + query), /152 per attempt/)
    assert.match(render('/cron-stones-cost?gear=tuvala-armor-1&target=4'), /Enter a Cron count/)
    assert.match(render('/cron-stones-cost?gear=tuvala-armor-0&target=5'), /Enter a Cron count/)
  } finally {
    setSaved('enhance.tooltipCrons', {})
  }
})

test('Cron shopping compares whole extractions for the shortfall only with an entered outfit price', () => {
  const route = '/cron-stones-cost?gear=blackstar-0&target=5'
  assert.doesNotMatch(render(route), /How to buy/)
  setSaved('enhance.outfit', { cost: 2200000000, count: 993 })
  try {
    const mixed = render(route)
    assert.match(mixed, /How to buy 3,670 Crons/)
    assert.match(mixed, /Extract 3 outfit items/)
    assert.match(mixed, /Buy 691 Cron Stones/)
    setSaved('enhance.cron', { id: 'blackstar-0', rank: 5, attempts: 1, owned: 3670 })
    const owned = render(route)
    assert.match(owned, /Use owned · 1 attempt/)
    assert.match(owned, /Budget to Anvil · 15/)
    assert.doesNotMatch(owned, /How to buy/)
  } finally {
    setSaved('enhance.cron', { id: 'blackstar-0', rank: 5, attempts: 1, owned: 0 })
    setSaved('enhance.outfit', { cost: 0, count: 993 })
  }
})

const { appendUpgrades, describeUpgrade, emptyPlan, documentFor } = await import('../src/features/enhance/planning.ts')
const { initialSession } = await import('../src/features/enhance/simulation.ts')
const { PlanReview } = await import('../src/features/enhance/PlanTransfer.tsx')
const { backupData } = await import('../src/lib/state.ts')
const one = { settings: { ...initialSession.settings, stack: 180 }, pity: 9 }
const two = {
  settings: { gear: 'sovereign-1', rank: 4, stack: 110, limit: 8, cron: true, artisan: false },
  pity: 19,
}

test('the upgrade plan renders checked rows, ingredient calculations, and region-specific saves', () => {
  const path = '/enhancing-simulator?tool=upgrade-plan'
  assert.match(render(path), /Choose an upgrade above/)
  assert.match(render('/enhancing-simulator/upgrade-plan'), /Upgrade Plan/)
  const plan = appendUpgrades({ ...emptyPlan, inventory: { cron: 100 } }, [one, two])
  setSaved('enhance.plan.EU', plan)
  try {
    const eu = render(path)
    assert.match(eu, /Material shopping list/)
    assert.match(eu, /Sovereign awakening weapon/)
    assert.match(eu, /Mass of Pure Magic/)
    assert.match(eu, /Owned Cron Stone/)
    assert.match(eu, /Copy list/)
    setSaved('region', 'NA')
    assert.match(render(path), /Choose an upgrade above/)
  } finally {
    setSaved('region', 'EU')
    setSaved('enhance.plan.EU', emptyPlan)
  }
})

test('reviewing plans exposes explicit choices without changing any saved data', () => {
  const before = JSON.stringify(backupData().data)
  const review = (doc) => renderToStaticMarkup(h(MemoryRouter, {}, h(PlanReview, { doc, close: () => {} })))
  const single = review(documentFor([one], 'upgrade'))
  assert.match(single, /Apply to simulator/)
  assert.match(single, /Also replace/)
  assert.match(single, /Add to plan/)
  assert.match(single, /counter stays at 0/)
  assert.match(single, /aria-checked="false"/)
  const group = review(documentFor([one, two], 'budget'))
  assert.match(group, /Add 2 upgrades/)
  assert.doesNotMatch(group, /Apply to simulator/)
  assert.match(render('/enhancing-simulator?share=ExampleLink'), /Share plan/)
  assert.match(render('/enhancing-simulator?share=invalid%20id'), /Import/)
  assert.equal(JSON.stringify(backupData().data), before)
})

test('import review distinguishes the shared Anvil from the actual local next roll in both directions', () => {
  const { step, pityId } = describeUpgrade(one)
  const ready = { ...one, pity: step.pity }
  const review = (item) =>
    renderToStaticMarkup(h(MemoryRouter, {}, h(PlanReview, { doc: documentFor([item], 'upgrade'), close: () => {} })))
  const localFresh = review(ready)
  assert.match(localFresh, /Anvil · 100%/)
  assert.match(localFresh, /Your next roll has a 3.8% chance and costs 3,670 Crons/)
  assert.match(localFresh, /Attempt limit in your simulator is 5/)
  setSaved('enhance.session.EU', { ...initialSession, pity: { [pityId]: step.pity } })
  try {
    const localReady = review(one)
    assert.match(localReady, /Your next roll is guaranteed by the Ancient Anvil and costs no Crons/)
    assert.match(localReady, /Attempt limit in your simulator is 1/)
    assert.doesNotMatch(review(ready), /Also replace/)
  } finally {
    setSaved('enhance.session.EU', initialSession)
  }
})

test('optimizer, mastery and history controls render with pre-update records', () => {
  setSaved('enhance.optimizer', { from: 100, to: 110, exact: false, stock: { faint: 1 } })
  const stack = render('/enhancing-simulator?tool=failstack-optimizer')
  assert.match(stack, /Fewest actions/)
  assert.match(stack, /Only use owned items/)
  assert.match(stack, /Availability of Faint Origin/)
  assert.match(render('/mastery-brackets/processing'), /Minimum batches/)
  assert.match(render('/mastery-brackets/gathering'), /First qualifying bracket/)
  const legacy = {
    id: 1,
    gear: 'blackstar-0',
    rank: 5,
    region: 'EU',
    material: 'flawless',
    count: 1,
    stack: 200,
    pity: 0,
    chance: 4.2,
    guaranteed: false,
    cron: 3670,
    success: false,
    drop: false,
    stackAfter: 201,
    pityAfter: 1,
    durability: 20,
    fragments: 20,
    copies: 0,
    cost: 12000000000,
    partial: false,
  }
  setSaved('enhance.session.EU', {
    ...initialSession,
    entries: [legacy],
    totals: { ...initialSession.totals, attempts: 1 },
  })
  try {
    const log = render('/enhancing-simulator')
    assert.match(log, /Filter by upgrade/)
    assert.match(log, /Filter by Cron use/)
    assert.match(log, /4.2% mean chance/)
    assert.doesNotMatch(log, /Review setup for attempt/)
    setSaved('enhance.session.EU', {
      ...initialSession,
      entries: [{ ...legacy, setup: one.settings, at: 1_791_000_000_000, batchId: 1 }],
    })
    assert.match(render('/enhancing-simulator'), /Review setup for attempt 1/)
  } finally {
    setSaved('enhance.session.EU', initialSession)
  }
})

const { ValueSummary } = await import('../src/features/enhance/EquipmentValue.tsx')
const { getEquipment } = await import('../src/features/enhance/equipment.ts')
const { readItemQuotes } = await import('../src/features/enhance/valuation.ts')

test('a specific Blackstar model crosses simulator, Cron calculator and upgrade plan without falling back to a sample weapon', () => {
  const params = '?gear=blackstar-item-731114&target=4'
  const simulator = render('/enhancing-simulator' + params)
  assert.match(simulator, /aria-label="Weapon class"/)
  assert.match(simulator, /aria-label="Equipment"/)
  assert.match(simulator, /Blackstar Gardbrace/)
  assert.match(simulator, /#731114 · Awakening weapon · Striker/)
  assert.match(simulator, /Starting · TRI/)
  assert.match(simulator, /Target · TET/)
  assert.match(simulator, /href="\/cron-stones-cost\?gear=blackstar-item-731114&amp;target=4"/)
  const cron = render('/cron-stones-cost' + params)
  assert.match(cron, /Blackstar Gardbrace/)
  assert.match(cron, /href="\/enhancing-simulator\?gear=blackstar-item-731114&amp;target=4"/)
  assert.match(cron, /591 per attempt/)
  const setup = { ...initialSession.settings, gear: 'blackstar-item-731114', rank: 4 }
  setSaved('enhance.plan.EU', appendUpgrades(emptyPlan, [{ settings: setup, pity: 0 }]))
  try {
    assert.match(render('/enhancing-simulator?tool=upgrade-plan'), /Blackstar Gardbrace/)
  } finally {
    setSaved('enhance.plan.EU', emptyPlan)
  }
  const gauntlet = render('/enhancing-simulator?gear=blackstar-1&target=4')
  assert.match(gauntlet, /#715017 · Main weapon · Striker \/ Mystic/)
  assert.match(gauntlet, /Blackstar Gauntlet/)
  const unlisted = render('/enhancing-simulator?gear=sovereign-0&target=8')
  assert.match(unlisted, /No verified market listing/)
  assert.doesNotMatch(unlisted, /Weapon class|Refresh equipment value/)
  assert.doesNotMatch(render('/enhancing-simulator?gear=blackstar-item-10010&target=5'), /Previewing a linked setup/)
})

test('inventory rendering distinguishes identical weapons, terminal copies, escaped labels and regional storage', () => {
  const copy = { id: 'one', label: 'Isla <main>', gear: 'blackstar-1', cls: 'Mystic', stage: 3 }
  const two = { ...copy, id: 'two', label: 'Spare', stage: 5 }
  setSaved('enhance.inventory.EU', [copy, two])
  try {
    const before = JSON.stringify(backupData().data)
    const page = render('/enhancing-simulator')
    assert.match(page, /Keep piece/)
    assert.match(page, /Load Isla &lt;main&gt; · TRI Blackstar Gauntlet/)
    assert.match(page, /View Spare · PEN Blackstar Gauntlet/)
    assert.match(page, /Edit Spare · PEN Blackstar Gauntlet/)
    assert.doesNotMatch(page, /Load Spare/)
    assert.match(page, /TRI Blackstar Gauntlet · Mystic/)
    assert.match(render('/enhancing-simulator?gear=blackstar-1&target=4'), /Load Isla &lt;main&gt;/)
    assert.equal(JSON.stringify(backupData().data), before)
    setSaved('region', 'NA')
    const foreign = render('/enhancing-simulator')
    assert.doesNotMatch(foreign, /Isla|Spare/)
    assert.match(foreign, /PC NA · #715001/)
  } finally {
    setSaved('region', 'EU')
    setSaved('enhance.inventory.EU', [])
  }
})

test('visible market estimates include the exact quoted tier link, source, UTC timestamp and cached status', () => {
  const piece = getEquipment('blackstar-1')
  const quotes = readItemQuotes(
    {
      source: 'Arsha v2 · snapshot',
      asOf: Date.UTC(2026, 11, 28, 21, 34),
      stale: true,
      data: [
        { id: 715017, sid: 18, minEnhance: 18, maxEnhance: 18, basePrice: 2345000000, currentStock: 0 },
        { id: 715017, sid: 0, minEnhance: 0, maxEnhance: 7, basePrice: 12345, currentStock: 1 },
        { id: 715001, sid: 19, minEnhance: 19, maxEnhance: 19, basePrice: 98765, currentStock: 1 },
      ],
    },
    'EU',
    715017,
  )
  const view = (region, source = quotes) =>
    renderToStaticMarkup(
      h(
        MemoryRouter,
        {},
        h(ValueSummary, {
          piece,
          region,
          stages: [
            { label: 'Starting', stage: 3 },
            { label: 'Target', stage: 4 },
          ],
          quotes: source,
          loading: false,
          refresh: () => {},
        }),
      ),
    )
  const page = view('EU')
  assert.match(page, /href="\/market\/item\/715017\/18"/)
  assert.match(page, /TRI Blackstar Gauntlet · 2,345,000,000 silver/)
  assert.match(page, /Arsha v2 · snapshot/)
  assert.match(page, /2026-12-28 21:34 UTC/)
  assert.match(page, /Cached/)
  assert.match(page, /0 in stock/)
  assert.equal(page.match(/Unpriced/g).length, 1)
  assert.doesNotMatch(page, /12,345|98,765|\/market\/item\/715001/)
  for (const unavailable of [view('NA'), view('EU', null)]) {
    assert.match(unavailable, /Market unavailable/)
    assert.doesNotMatch(unavailable, /Arsha|2,345,000,000|href=/)
  }
})
