import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import 'tsx/esm'

const css = registerHooks({
  load(url, context, next) {
    if (url.endsWith('.css')) return { format: 'module', source: '', shortCircuit: true }
    return next(url, context)
  },
})
const { Planner } = await import('../src/features/gear/shared.tsx')
const { PickerPreview, ArtifactPreview } = await import('../src/features/gear/ItemPreview.tsx')
const { orderedArtifacts } = await import('../src/features/gear/lightstones.ts')
const { equipmentFor, slotType } = await import('../src/features/gear/equipment.ts')
const { blankBuild } = await import('../src/features/gear/build.ts')
css.deregister()

const source = (name) => JSON.parse(readFileSync(new URL('../docs/sources/' + name + '.json', import.meta.url)))
const checks = source('gear-item-previews')
const images = source('item-sources')
function previewText(markup) {
  return markup
    .replace(/<[^>]+>/g, '')
    .replaceAll('&#x27;', "'")
    .replaceAll('&quot;', '"')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .replace(/\s/g, '')
}

test('every public combat and artifact picker preview renders the observed grade, stats, sets and artwork', () => {
  let equipment = 0,
    artifacts = 0
  const lists = new Set()
  for (const [cls, category, count, expected] of checks.lists) {
    const label = cls + ' ' + category
    lists.add(label)
    const b = { ...blankBuild('Build #1', 'fresh'), cls }
    const slot = Object.keys(slotType).find((k) => slotType[k] === category)
    const artifact = category === 'artifact'
    const items = artifact
      ? orderedArtifacts('Rarity')
      : equipmentFor(category, cls).filter((g) => g.family !== 'Preonne' && g.key !== 'khan-life')
    assert.equal(items.length, count, label)
    const entries = items.map((item, index) => {
      const contents = artifact ? h(ArtifactPreview, { item }) : h(PickerPreview, { item, slot })
      const html = renderToStaticMarkup(h(Planner.Provider, { value: { b } }, contents))
      const id = html.match(/<img[^>]*src="\/gear\/items\/(\d+)\.webp"/)?.[1]
      assert.ok(images[id], label + ' ' + item.key)
      const sprite = images[id][0].split('/').at(-1)
      const value = previewText(html)
      const fix = checks.correction
      if (cls === fix.class && category === fix.category && index === fix.index) {
        assert.ok(value.startsWith('PEN' + fix.displayName.replaceAll(' ', '') + 'MainWeaponV'))
        assert.equal(sprite, fix.displayIcon)
      }
      return [value, sprite]
    })
    assert.equal(createHash('sha256').update(JSON.stringify(entries)).digest('hex'), expected, label)
    if (artifact) artifacts += count
    else equipment += count
  }
  assert.deepEqual([lists.size, equipment, artifacts], [108, 4724, 25])
})
