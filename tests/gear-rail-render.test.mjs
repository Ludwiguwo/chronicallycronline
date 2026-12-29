import test from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { Tooltip } from 'radix-ui'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { default: StatsRail, RailLimits } = await import('../src/features/gear/StatsRail.tsx')
const { default: RailSilver } = await import('../src/features/gear/RailSilverPanel.tsx')
const { Planner } = await import('../src/features/gear/shared.tsx')
const { blankBuild, templateBuild, calculate } = await import('../src/features/gear/build.ts')
css.deregister()

function render(b, component = StatsRail, props = {}) {
  const value = { b, summary: calculate(b), library: { active: b.id, builds: [b] }, part: 'build', open() {} }
  const html = renderToStaticMarkup(
    h(MemoryRouter, null, h(Planner.Provider, { value }, h(Tooltip.Provider, null, h(component, props)))),
  )
  assert.doesNotMatch(html, /NaN|undefined|Infinity/)
  return html
}
test('default rail renders three accessible tabs and all eight mastery dialogs have named triggers', () => {
  const html = render(blankBuild('Build #1', 'id'))
  assert.equal(html.match(/role="tab"/g)?.length, 3)
  assert.equal(html.match(/aria-haspopup="dialog"/g)?.length, 8)
  for (const name of ['Gathering', 'Hunting', 'Cooking', 'Alchemy', 'Processing', 'Training', 'Fishing', 'Sailing'])
    assert.ok(html.includes('aria-label="' + name + '"'))
  assert.match(html, /placeholder="Search for Stats"/)
  assert.match(html, /aria-pressed="false"/)
  assert.match(html, /Total Awakening AP/)
  assert.match(html, /Health Points/)
  assert.match(html, /464LT/)
  assert.doesNotMatch(html, /Stat Limits|Nothing to see here/)
})

test('war limits expose both headings, mode and tier selectors, and one non-counting PvP detail row', () => {
  const html = render(blankBuild('Build #1', 'id'), RailLimits, {
    limits: { mode: 'Nodewar', tier: 'Tier 1' },
    change() {},
  })
  assert.match(html, /aria-label="War type"/)
  assert.match(html, /aria-label="Tier"/)
  assert.match(html, /1 \/ 20 met/)
  assert.equal(html.match(/data-met="true"/g)?.length, 1)
  assert.equal(html.match(/data-met="false"/g)?.length, 19)
  assert.match(html, /\+ Extra AP Against Adventurers/)
  assert.match(html, /0\.15%/)
  assert.match(html, /Required/)
  assert.match(html, /Yours/)
})

test('silver only exposes price controls for populated builds and uses class-specific artwork', () => {
  const blank = render(blankBuild('Build #1', 'id'), RailSilver)
  assert.match(blank, /Nothing to see here/)
  assert.doesNotMatch(blank, /Material prices/)
  const b = templateBuild('blackstar')
  b.gear.main.price = 19_400_000_000
  const html = render(b, RailSilver)
  assert.match(html, /aria-label="Material prices"/)
  assert.match(html, /aria-label="Refresh market prices"/)
  assert.match(html, /Blackstar Longsword/)
  assert.match(html, /19\.40 B/)
  assert.match(html, /\/gear\/items\/715001\.webp/)
  assert.match(html, /aria-label="Custom price"/)
})
test('life builds omit Caps and combat groups while keeping mastery shortcuts and stat search', () => {
  const html = render({ ...blankBuild('Build #2', 'life'), kind: 'life' })
  assert.equal(html.match(/role="tab"/g)?.length, 2)
  assert.doesNotMatch(html, /Caps|Total Attack AP|Defense \(|Health Points|Resistance/)
  assert.match(html, /Gathering Time/)
  assert.match(html, /Weight Limit/)
  assert.match(html, /aria-label="Fishing"/)
  assert.match(html, /placeholder="Search for Stats"/)
})
