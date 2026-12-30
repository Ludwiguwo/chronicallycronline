import { test } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
  },
})
const gear = (name) => import('../src/features/gear/' + name + '.tsx')
const { Planner } = await gear('shared')
const { CrystalPanel, CrystalEditor, default: CrystalPage } = await gear('CrystalPage')
const { ConsumablePanel, ConsumableEditor, default: ConsumablesPage } = await gear('ConsumablesPage')
const { AddonPanel, AddonEditor, default: AddonsPage } = await gear('AddonsPage')
const { ArtifactPanel, default: ArtifactsPage } = await gear('ArtifactsPage')
const { setStones } = await gear('ArtifactEditor')
const { durationLabel, elapsedLabel } = await import('../src/features/gear/consumables.ts')
const { effectText } = await gear('AddonPicker')
const { blankBuild, calculate, templateBuild } = await import('../src/features/gear/build.ts')
const { combinations } = await import('../src/features/gear/combinations.ts')
const { exampleLoadout } = await import('../src/features/gear/loadoutPresets.ts')
css.deregister()
const blank = () => blankBuild('Starter', 'starter')
function render(component, b = blank(), props = {}, path = '/character/default') {
  const value = { b, summary: calculate(b), library: { active: b.id, builds: [b] }, change: () => true }
  const html = renderToStaticMarkup(
    h(
      MemoryRouter,
      { initialEntries: [path] },
      h(Tooltip.Provider, {}, h(Planner.Provider, { value }, h(component, props))),
    ),
  )
  assert.doesNotMatch(html, /NaN|undefined|(?<!of )Infinity|\/api\/icon\/|\/gear\/items\/-\d|\/gear\/classes\/null/)
  return html
}

test('inline panels present a keyboard-selectable None state and a usable example', () => {
  for (const [panel, kind] of [
    [CrystalPanel, 'crystals'],
    [ConsumablePanel, 'consumables'],
    [AddonPanel, 'addons'],
  ]) {
    const html = render(panel)
    assert.match(html, /No preset selected/)
    assert.match(html, /role="radiogroup"/)
    assert.match(html, /role="radio".*?aria-checked="true"/)
    assert.match(html, /Example Preset/)
    assert.match(html, /Manage presets/)
    assert.match(html, /Create New/)
    if(kind==='crystals'){
      assert.doesNotMatch(html,/\/gear\/items\//)
      assert.match(html,/Edit Example Preset/)
      continue
    }
    assert.match(html, /\/gear\/(skills|items|buffs)\//)
    const active = render(panel, exampleLoadout(blank(), kind))
    assert.ok(!active.includes('No preset selected'))
    assert.match(active, /Unlink preset/)
    assert.match(active, /Edit Example Preset/)
  }
})

test('direct editors show actual socket geometry, buff replacement cues and class choices without preset controls', () => {
  const b = templateBuild('sovereign')
  const crystals = render(CrystalEditor, b)
  assert.equal((crystals.match(/class="[^"]*\bgl-socket\b/g) ?? []).length, 23)
  assert.match(crystals, /Battle Fortune 1/)
  assert.match(crystals, /Outfit/)
  assert.match(crystals, /Kharazad/)
  assert.match(crystals, /Animation/)
  assert.match(crystals, /Compare presets/)
  const buffs = render(ConsumableEditor, exampleLoadout(b, 'consumables'))
  assert.match(buffs, /Simple Cron Meal/)
  assert.match(buffs, /Replaces Simple Cron Meal/)
  assert.match(buffs, /Remove Simple Cron Meal/)
  assert.match(buffs, /Hourly cost/)
  assert.match(buffs, /Catalog layout/)
  assert.match(buffs, /\/gear\/buffs\/skillandexp_up.webp/)
  const addons = render(AddonEditor, exampleLoadout(blank(), 'addons'))
  assert.equal((addons.match(/aria-label="Edit skill \d/g) ?? []).length, 6)
  assert.equal((addons.match(/aria-label="Move skill \d/g) ?? []).length, 6)
  assert.match(addons, /\/gear\/skills\/phm_skill_1733.webp/)
  assert.match(addons, /Skill Add-on Available/)
  assert.match(addons, /aria-label="Specialization"/)
  for (const html of [crystals, buffs, addons])
    assert.doesNotMatch(html, /Manage presets|No preset selected|Create New/)
})

test('artifact side and socket inputs select the correct half and preserve the other half of the build', () => {
  const b = blank()
  b.artifacts = ['kabua', 'dehkia-dr-h']
  b.stones = [758003, 758003, 758003, 766101]
  const before = structuredClone(b)
  const left = render(ArtifactPanel, b, { slot: 0 })
  assert.match(left, /\/gear\/items\/742269.webp/)
  assert.match(left, /Heralding/)
  assert.match(left, /Lightstone 2/)
  assert.doesNotMatch(left, /Lightstone 4/)
  const right = render(ArtifactPanel, b, { slot: 1, socket: 3 })
  assert.match(right, /\/gear\/items\/91000002.webp/)
  assert.match(right, /Lightstone 4/)
  assert.doesNotMatch(right, /Lightstone 2/)
  assert.match(right, /Iridescent Lightstone/)
  assert.match(right, /The Wild/)
  assert.match(right, /Pick Set/)
  assert.match(right, /Including Lightstone Effects/)
  assert.match(render(ArtifactPanel), /\/gear\/slots\/artifact.png/)
  assert.deepEqual(b, before)
  b.artifacts = ['', 'dehkia-dr-h']
  assert.match(render(ArtifactPanel, b), /planned lightstones are inactive/)
})

test('three-stone sets clear the fourth slot and unavailable amplified tiers are left intact', () => {
  const three = combinations.find((s) => s.ids.length === 3)
  assert.deepEqual(setStones(three), [...three.ids, 0])
  assert.deepEqual(
    setStones(
      combinations.find((s) => s.name === 'The Wild'),
      true,
    ),
    [758203, 758203, 758203, 766101],
  )
  assert.deepEqual(
    setStones(
      combinations.find((s) => s.life),
      true,
    ),
    setStones(combinations.find((s) => s.life)),
  )
  for (const c of combinations) for (const amplified of [true, false]) assert.equal(setStones(c, amplified).length, 4)
})

test('descriptive effects are visible beside numeric totals and disappear when their sockets are inactive', () => {
  const b = blank()
  b.session.ids = [9366, 761]
  const buffs = render(ConsumableEditor, b)
  assert.match(buffs, /class="gl-effect-note".*?Frostbite immunity/)
  assert.match(buffs, /prevents concealment/)
  assert.doesNotMatch(buffs, /No active effects/)
  b.crystals[0] = -18
  b.crystals[1] = -18
  assert.match(render(CrystalEditor, b), /class="gl-stat".*?Additional Counter Attack Damage.*?20%/)
  b.crystals[0] = 0
  b.crystals[1] = 0
  b.unlocks.quest = 0
  b.crystals[12] = -18
  const locked = render(CrystalEditor, b)
  assert.doesNotMatch(locked, /class="gl-effect-note"/)
  assert.match(locked, /No active effects/)
})

test('standalone planners retain catalogs, price tools and manual skill controls', () => {
  for (const [page, label] of [
    [CrystalPage, 'Search crystals'],
    [ConsumablesPage, 'Refresh times'],
    [AddonsPage, 'Skill 6 effect 2'],
  ]) {
    const rendered = render(page)
    assert.ok(rendered.includes(label), label)
    assert.match(rendered, /Manage presets/)
  }
  assert.match(render(ArtifactsPage, blank(), {}, '/artifacts/combat/lightstone/sets'), /Favorite Prayer for Victory/)
  assert.match(render(ArtifactsPage, blank(), {}, '/artifacts/lifeskill/stats'), /Sethra/)
  assert.match(render(ArtifactsPage, blank(), {}, '/artifacts/lifeskill/lightstone/stats'), /Lightstone of Flora/)
})

test('fractional and extended consumables and actual skill timings are legible', () => {
  assert.equal(durationLabel(1 / 3), '20s')
  assert.equal(durationLabel(5.5), '5m 30s')
  assert.equal(durationLabel(129600), '90d')
  assert.equal(elapsedLabel(61 + 1 / 3), '1h 01m 20s')
  assert.match(effectText('bleeding', 1), /100 bleeding damage per 3 sec for 9 sec/)
  assert.match(effectText('speed', 2), /10% for 12 sec/)
  assert.match(effectText('recovery', 2), /Instantly recover 35 HP per target/)
  assert.match(effectText('monster', 3), /legacy/)
})
