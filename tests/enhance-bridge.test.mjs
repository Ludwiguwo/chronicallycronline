import test from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { equipmentPaths, purchasePath, simulationPaths } from '../src/features/enhance/lab/bridge.ts'
import { benchItems, itemById, itemForMarket, stageNames, levelOf } from '../src/features/enhance/lab/items.ts'
import { ruleKey, gradeNumber, choices } from '../src/features/enhance/lab/catalog.ts'
import {
  resources,
  keysFor,
  expandKeys,
  compileBook,
  equipmentChoice,
  stackKeys,
  stoneKeys,
  resourceIcon,
} from '../src/features/enhance/lab/resources.ts'
import { polishing } from '../src/features/enhance/lab/polishing.ts'
import { freshLog, changeLevel, newResult, tap } from '../src/features/enhance/lab/journal.ts'
import { ledger, journalKeys } from '../src/features/enhance/lab/ledger.ts'
import { forecast, makeContext } from '../src/features/enhance/lab/cost.ts'
import 'tsx/esm'
const { equipmentById } = await import('../src/features/enhance/equipment.ts')
import { utilityListings } from '../src/features/gear/utilityListings.ts'

const url = (s) => new URL(s, 'http://localhost')
const params = (s) => url(s).searchParams

test('planner hands, reforms, gear stages, life equipment and hulls carry their own item', () => {
  const back = '/character/default/upgrade-path'
  const context = { class: 'Warrior', slot: 'main', return: back }
  const sword = equipmentPaths({ name: 'Fiery Sovereign Longsword', level: 7 }, 9, context)
  assert.equal(url(sword.cost).pathname, '/enhancing-simulator/costs/sovereign-0')
  assert.deepEqual(Object.fromEntries(params(sword.cost)), {
    from: 'SEP',
    to: 'NOV',
    item: 'sovereign-longsword',
    ...context,
  })
  assert.equal(params(sword.track).get('start'), 'SEP')
  assert.equal(params(equipmentPaths({ name: 'Moonlit Deboreka Necklace', level: 4 }).cost).get('to'), 'PEN')
  assert.equal(params(equipmentPaths({ name: 'Blackstar Longsword', id: 715001, level: 7 }).track).get('start'), '+7')
  assert.equal(params(equipmentPaths({ name: 'Blackstar Longsword', id: 715001, level: 15 }).cost).get('to'), 'PRI')
  assert.equal(equipmentPaths({ name: 'Blackstar Armor', level: 20 }), undefined)
  assert.equal(equipmentPaths({ name: 'Tuvala Necklace', level: 5 }), undefined)
  assert.equal(equipmentPaths({ name: 'Godr-Ayed Longsword', level: 2 }).cost, undefined)
  assert.ok(equipmentPaths({ name: 'Godr-Ayed Longsword', level: 2 }).track)
  const orb = equipmentPaths({ name: 'Evergreen Orb', level: 15 })
  assert.equal(params(orb.cost).get('from'), 'Base')
  assert.equal(params(orb.cost).get('to'), 'DEC')
  for (const list of Object.values(utilityListings))
    for (const [id, name] of list) {
      if (!name.startsWith('Manos ') && !name.startsWith('Preonne ') && !name.includes("Falasi's ")) continue
      const item = itemForMarket(id)
      assert.equal(item.name, name)
      const p = equipmentPaths({ name, id, level: 0 })
      assert.equal(params(p.track).get('item'), item.id)
      assert.equal(params(p.cost).get('item'), item.id)
    }
  for (const type of ['Life', 'Protection', 'Destruction']) {
    const stone = equipmentPaths({ name: 'Resplendent Alchemy Stone of ' + type, level: 0 })
    assert.equal(params(stone.track).get('start'), 'Resplendent')
    assert.ok(stone.cost.endsWith('/' + type.toLowerCase()))
  }
})

test('market groups and every eligible simulator hand resolve to a supported grade', () => {
  for (const item of benchItems) {
    const c = item.choice
    if (!c) continue
    if (item.market) assert.equal(itemForMarket(item.market), item)
    const sim = equipmentById.get(item.sim)
    if (item.sim) assert.ok(sim, item.sim)
    for (const [i, s] of c.steps.entries()) {
      const n = gradeNumber(c, i + 1)
      assert.equal(levelOf(item, n), i + 1)
      if (item.market && !item.legacy) {
        const p = purchasePath(item.market, n, n, i)
        assert.equal(params(p.url).get('to'), s.target, item.name)
        assert.equal(params(p.url).get('item'), item.id)
      }
      if (sim?.steps.some((step) => step.target === s.rank)) {
        const pair = simulationPaths(item.sim, s.rank, item.id)
        assert.equal(params(pair.cost).get('item'), item.id)
        assert.equal(params(pair.cost).get('to'), s.target)
        assert.equal(params(pair.track).get('start'), stageNames(item)[i])
      }
    }
  }
  const grouped = purchasePath(715001, 8, 15, 0)
  assert.equal(grouped.label, 'Buy vs enhance · +15')
  assert.equal(params(grouped.url).get('return'), '/market/item/715001/0')
  assert.equal(purchasePath(715001, 1, 7, 0), undefined)
  assert.equal(purchasePath(999999999, 0, 0, 0), undefined)
})

test('a tradeable base is priced by equipment ID in forecast and journal without splitting shared recommendations', () => {
  const ring = itemById('manos-2'),
    neck = itemById('manos-0')
  const r = equipmentChoice(ring.choice, ring),
    n = equipmentChoice(neck.choice, neck)
  assert.notEqual(r.base, n.base)
  assert.equal(ruleKey(r, r.steps[0]), ruleKey(n, n.steps[0]))
  const keys = expandKeys(journalKeys([ring, neck]))
  const listings = { '705511:0': { price: 155000000, stock: 0 }, '705509:0': { price: 80000000, stock: 7 } }
  const { book, sources } = compileBook(keys, 'region', listings, { gem: 10000000 }, {})
  assert.equal(book[r.base], 155000000)
  assert.equal(sources[r.base].listed.stock, 0)
  assert.equal(book[n.base], 80000000)
  const c = makeContext(book)
  assert.ok(forecast(r, c)[0].level.total > forecast(n, c)[0].level.total)
  const first = (i) => ledger(changeLevel(freshLog(i, 'Base'), 'PRI', tap(newResult, 2, true)), c).rows[0]
  assert.equal(first(ring).spent.total - first(neck).spent.total, 75000000)
  assert.equal(compileBook(keys, 'cNA', listings, {}, {}).book[r.base], undefined)
  assert.equal(compileBook(keys, 'region', listings, { [r.base]: 0 }, {}).book[r.base], 0)
  assert.equal(compileBook(keys, 'region', listings, {}, { [r.base]: true }).book[r.base], 130975000)
  assert.equal(compileBook(keys, 'example', {}, {}, {}).book[r.base], r.example)
  const sword = itemById('sovereign-longbow')
  const base = resources[equipmentChoice(sword.choice, sword).base]
  assert.equal(base.item, 715003)
  assert.equal(base.grade, 20)
})

test('all catalog keys resolve to inputs, including bundled polishing icons and alternate art', () => {
  const keys = expandKeys([...stackKeys, ...stoneKeys, ...choices.flatMap(keysFor), ...journalKeys(benchItems)])
  const images = new Set(benchItems.map((i) => i.icon))
  for (const key of keys) {
    assert.ok(resources[key], key)
    images.add(resourceIcon(key))
  }
  for (const [id] of Object.values(polishing).flat()) images.add(id)
  for (const id of images) if (id) assert.ok(existsSync('public/gear/items/' + id + '.webp'), String(id))
})
