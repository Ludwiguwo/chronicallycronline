import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import 'tsx/esm'

const { classNames } = await import('../src/lib/classes.ts')
const { calculate, templateBuild, templates, withClass } = await import('../src/features/gear/build.ts')
const { gearItemUrl } = await import('../src/features/gear/itemArtwork.ts')
const { railSkills, masteryIcon, masteryGroups } = await import('../src/features/gear/railMastery.ts')
const { railStats } = await import('../src/features/gear/railModel.ts')
const { railSilver } = await import('../src/features/gear/railSilver.ts')
const { emptyPrices } = await import('../src/features/gear/pricing.ts')
const { pieceIcon, reforgeIcon } = await import('../src/features/gear/equipment.ts')

test('stat breakdowns, Silver listings and mastery dialogs use bundled artwork across classes and templates', () => {
  const files = new Set([gearItemUrl(1)])
  const artwork = (row) => (row.icon ? gearItemUrl(row.icon) : row.image)
  for (const skill of railSkills) files.add(masteryIcon(skill))
  for (const row of masteryGroups) for (const id of [row.left, row.right]) files.add(gearItemUrl(id))
  for (let id = 0; id < 22; id++) files.add(gearItemUrl(reforgeIcon(id)))
  for (const name of Object.keys(templates)) {
    const base = templateBuild(name)
    for (const cls of classNames) {
      const b = withClass(base, cls)
      const rows = railStats(b, calculate(b)).flatMap((group) => group.rows)
      for (const row of rows) for (const part of row.parts) if (artwork(part)) files.add(artwork(part))
      const silver = railSilver(b, emptyPrices)
      for (const item of [...silver.groups.flatMap((group) => group.items), ...silver.preset.items]) {
        if (item.empty) continue
        const src = artwork(item)
        assert.ok(src, [name, cls, item.name].join(' · '))
        files.add(src)
        const piece = b.gear[item.key]
        if (piece) assert.equal(item.icon, pieceIcon(piece, cls), [name, cls, item.name].join(' · '))
      }
    }
  }
  for (const path of files) {
    assert.ok(path.startsWith('/gear/'), path)
    assert.ok(existsSync(new URL('../public' + path, import.meta.url)), path)
  }
})
