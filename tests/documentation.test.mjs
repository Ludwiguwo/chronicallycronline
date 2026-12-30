import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { test } from 'node:test'
import 'tsx/esm'
const { allTools, otherPages } = await import('../src/data/tools.ts')
const docs = [
  'README.md',
  'PRODUCT.md',
  'DESIGN.md',
  ...readdirSync('docs')
    .filter((f) => f.endsWith('.md'))
    .map((f) => 'docs/' + f),
]
const read = (path) => readFileSync(path, 'utf8')
const map = read('docs/coverage.md')
const captures = JSON.parse(read('docs/sources/public-pages.json'))

test('the public coverage map links to each primary tool and every public source', () => {
  for (const tool of [...allTools, ...otherPages]) {
    const local = '(http://localhost:5173' + tool.path + ')'
    assert.ok(map.includes(local), tool.name)
    if (allTools.includes(tool)) {
      const row = map.split('\n').find((line) => line.includes(local))
      const workshop = {
        'Enhancement Workshop': 'enhancement-workshop',
        'Enhancement Costs': 'enhancement',
        'Failstack Cost': 'fs-cost',
        'Alchemy Stones': 'alchemy-stones',
      }[tool.name]
      assert.ok(
        row.includes(workshop ? '(https://bdoworkshop.com/' + workshop + ')' : '(https://garmoth.com/'),
        tool.name + ' needs a public reference',
      )
      assert.equal(row.split('|').length, 6, tool.name + ' needs a workflow and limit')
    }
  }
  const files = Array.from(map.matchAll(/\((https:\/\/garmoth\.com\/[^\s)]*)\)/g), (m) => m[1]).sort()
  assert.deepEqual(files, captures.map((c) => c.source).sort())
})
test('links and heading references in the local documentation resolve', () => {
  const broken = []
  for (const file of docs) {
    const links = read(file).matchAll(/\]\(([^)\s]+)\)/g)
    for (const [, target] of links) {
      if (/^(?:https?:|mailto:|t3-thread:)/.test(target)) continue
      const [relative, fragment] = target.split('#')
      const path = relative ? resolve(dirname(file), decodeURIComponent(relative)) : resolve(file)
      if (!existsSync(path)) {
        broken.push(file + ' → ' + target)
        continue
      }
      if (!fragment || !path.endsWith('.md')) continue
      const headings = Array.from(read(path).matchAll(/^#{1,6}\s+(.+)$/gm), (m) =>
        m[1]
          .toLowerCase()
          .replace(/[^\p{L}\d _-]/gu, '')
          .replace(/ /g, '-'),
      )
      if (!headings.includes(decodeURIComponent(fragment))) broken.push(file + ' → ' + target)
    }
  }
  assert.deepEqual(broken, [])
})
