import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import 'tsx/esm'

const { gear, pityKey, rankName, stepFor } = await import('../src/features/enhance/gear.ts')
const {
  equipment,
  equipmentById,
  getEquipment,
  itemStages,
  linkedEquipment,
  weaponForClass,
  weaponInfo,
  weapons,
  weaponsFor,
} = await import('../src/features/enhance/equipment.ts')
const { classNames } = await import('../src/lib/classes.ts')
const { listingId, listingLevel, readItemQuotes, valueAt, variantsPath } =
  await import('../src/features/enhance/valuation.ts')
const { documentFor, readDocument, stagePreset, describeUpgrade, trialFor, emptyPlan, appendUpgrades } =
  await import('../src/features/enhance/planning.ts')
const { enhanceEntries } = await import('../src/features/enhance/backup.ts')
const { initialSession, simulate } = await import('../src/features/enhance/simulation.ts')
const { historyTargets, historyCSV } = await import('../src/features/enhance/history.ts')
const regions = ['EU', 'NA', 'KR', 'RU', 'SA', 'SEA', 'TH']
const snapshot = (name) =>
  JSON.parse(gunzipSync(readFileSync(new URL('../server/market/snapshots/' + name + '.json.gz', import.meta.url))))
const gauntlet = getEquipment('blackstar-1')
const gardbrace = getEquipment('blackstar-item-731114')
const sword = getEquipment('blackstar-0')
const blackstar = weapons.map((w) => w.piece)

test('verified weapon models keep the existing equipment profile IDs and exact slot rules', () => {
  assert.equal(gear.length, 46)
  assert.equal(equipment.length, 122)
  assert.equal(equipmentById.size, equipment.length)
  assert.equal(blackstar.length, 80)
  assert.equal(new Set(blackstar.map((v) => v.icon)).size, 80)
  for (const original of gear) assert.equal(getEquipment(original.id), original)
  for (const weapon of blackstar) {
    const profile = gear.find((g) => g.key === 'blackstar' && g.part === weapon.part)
    assert.equal(profile.steps, weapon.steps)
    assert.equal(profile.shared, weapon.shared)
    assert.equal(pityKey(weapon, stepFor(weapon, 5)), 'blackstar-5')
    assert.deepEqual(
      weapon.steps.map((s) => s.target),
      [4, 5],
    )
  }
  assert.equal(gauntlet.name, 'Blackstar Gauntlet')
  assert.equal(gauntlet.icon, 715017)
  assert.equal(gardbrace.name, 'Blackstar Gardbrace')
  assert.equal(gardbrace.icon, 731114)
  assert.equal(weaponInfo(gardbrace).slot, 'Awakening weapon')
  assert.deepEqual(weaponInfo(gauntlet).classes, ['Striker', 'Mystic'])
  assert.deepEqual(weaponInfo(getEquipment('blackstar-item-749261')).classes, ['Deadeye', 'Agent'])
  assert.equal(weaponInfo(getEquipment('tuvala-weapon-0')), undefined)
})

test('all supported equipment links keep the requested model and tier without changing query parameters', () => {
  let total = 0
  for (const piece of equipment) {
    for (const step of piece.steps) {
      const params = new URLSearchParams({ gear: piece.id, target: String(step.target), stack: '200' })
      const original = params.toString()
      const linked = linkedEquipment(params)
      assert.equal(linked.piece, piece)
      assert.equal(linked.step, step)
      assert.equal(params.toString(), original)
      total++
    }
    for (const target of ['invalid', '999', '1e1', '']) {
      assert.equal(linkedEquipment(new URLSearchParams({ gear: piece.id, target })), undefined)
    }
  }
  assert.equal(total, 625)
})

test('verified class switches follow the hand and never invent an awakening listing', () => {
  for (const cls of classNames) {
    const choices = weaponsFor(cls)
    assert.equal(choices.length, cls === 'Shai' ? 2 : 3)
    assert.equal(new Set(choices.map((c) => c.slot)).size, choices.length)
    for (const row of choices) assert.equal(weaponForClass(row.piece, cls), row.piece)
  }
  assert.deepEqual(weaponsFor(''), weapons)
  assert.deepEqual(weaponsFor('unknown'), [])
  assert.equal(weaponForClass(sword, 'unknown'), undefined)
  assert.equal(weaponForClass(sword, 'Striker'), gauntlet)
  assert.equal(weaponForClass(gauntlet, 'Mystic'), gauntlet)
  assert.equal(weaponForClass(gardbrace, 'Mystic').name, 'Blackstar Cestus')
  assert.equal(weaponForClass(getEquipment('blackstar-3'), 'Striker').name, 'Blackstar Vambrace')
  assert.equal(weaponsFor('Shai').some((w) => w.slot === 'Awakening weapon'), false)
  assert.equal(weaponInfo(weaponForClass(gardbrace, 'Shai')).slot, 'Main weapon')
  const scythe = weaponForClass(gardbrace, 'Agent')
  assert.equal(scythe.name, 'Blackstar Wraith Scythe')
  assert.equal(listingId(scythe), 731131)
  assert.equal(weaponInfo(scythe).slot, 'Awakening weapon')
})

test('market-backed identities match the seven bundled Arsha catalogs and supplemental listings', () => {
  const listed = equipment.filter((p) => listingId(p))
  assert.equal(listed.length, 100)
  for (const region of regions) {
    const data = snapshot(region)
    const byId = new Map(data.items.map((item) => [item.id, item]))
    const scythe = snapshot(region + '-equipment').variants.filter((row) => row.id === 731131)
    assert.deepEqual(scythe.map((row) => row.sid), [0, 8, 11, 13, 14, 15, 16, 17, 18, 19, 20])
    assert.ok(scythe.every((row) => row.name === 'Blackstar Wraith Scythe' && row.basePrice > 0))
    assert.equal(data.region, region)
    for (const piece of listed) {
      const row = byId.get(listingId(piece)) ?? scythe.find((row) => row.id === listingId(piece))
      assert.equal(row?.name, piece.name.replaceAll('’', "'"), piece.name + ' in ' + region)
      const weapon = weaponInfo(piece)
      if (weapon && byId.has(row.id))
        assert.equal(row.mainCategory, { 'Main weapon': 1, 'Awakening weapon': 10, 'Sub-weapon': 5 }[weapon.slot])
    }
    const ids = data.items
      .filter((v) => [1, 5, 10].includes(v.mainCategory) && v.name.startsWith('Blackstar '))
      .map((v) => v.id)
    assert.deepEqual(new Set(blackstar.map((p) => p.icon)), new Set([...ids, scythe[0].id]))
  }
})

test('market levels distinguish +15, TRI, TET, PEN, accessory and Slumbering Origin tiers', () => {
  assert.equal(listingLevel(gauntlet, 2), 17)
  assert.equal(listingLevel(gauntlet, 3), 18)
  assert.equal(listingLevel(gauntlet, 4), 19)
  assert.equal(listingLevel(gauntlet, 5), 20)
  assert.equal(listingLevel(gauntlet, 1), undefined)
  assert.equal(listingLevel(gauntlet, 6), undefined)
  assert.equal(listingLevel(getEquipment('boss-0'), 0), 15)
  assert.equal(listingLevel(getEquipment('boss-0'), 1), 16)
  assert.equal(listingLevel(getEquipment('apeiron-0'), 0), 0)
  assert.equal(listingLevel(getEquipment('preonne-1'), 10), 10)
  assert.equal(listingLevel(getEquipment('slumbering-1'), 5), 5)
  for (const id of ['sovereign-0', 'tuvala-weapon-0', 'tuvala-armor-3', 'edana-3', 'kharazad-0', 'ekleta-2']) {
    const unsupported = getEquipment(id)
    assert.equal(listingId(unsupported), undefined)
    assert.equal(listingLevel(unsupported, 5), undefined)
  }
  assert.equal(variantsPath('EU', gauntlet.icon), '/api/market/variants?region=EU&ids=715017')
  assert.equal(variantsPath('NA', gardbrace.icon), '/api/market/variants?region=NA&ids=731114')
})

test('the bundled regional variants give exact values and links at the requested stages only', () => {
  for (const region of regions) {
    const { variants, asOf } = snapshot(region + '-detail')
    for (const id of ['blackstar-0', 'blackstar-2', 'boss-0', 'slumbering-0']) {
      const piece = getEquipment(id)
      const quotes = readItemQuotes(
        { region, data: variants, asOf, source: 'Arsha v2 · snapshot', stale: true },
        region,
        listingId(piece),
      )
      assert.equal(quotes.asOf, asOf)
      assert.equal(quotes.stale, true)
      for (const stage of itemStages(piece)) {
        const row = variants.find(
          (v) => v.id === piece.icon && v.minEnhance === listingLevel(piece, stage) && v.maxEnhance === v.minEnhance,
        )
        const value = valueAt(quotes, region, piece, stage)
        if (!row) {
          assert.equal(value, undefined)
          continue
        }
        assert.equal(value.basePrice, row.basePrice)
        assert.equal(value.url, '/market/item/' + row.id + '/' + row.sid)
      }
    }
  }
})

test('unknown, grouped, stale-region or malformed listings cannot substitute another tier or weapon', () => {
  const row = { id: 715017, sid: 14, minEnhance: 18, maxEnhance: 18, basePrice: 42, currentStock: 0 }
  const fixture = { region: 'EU', data: [row], source: 'Test fixture', asOf: 1798486835000 }
  const parse = (data) => readItemQuotes({ ...fixture, data }, 'EU', 715017)
  const quotes = parse([row])
  assert.equal(valueAt(quotes, 'EU', gauntlet, 3).url, '/market/item/715017/14')
  assert.equal(valueAt(quotes, 'EU', gauntlet, 3).currentStock, 0)
  assert.equal(valueAt(quotes, 'NA', gauntlet, 3), undefined)
  assert.equal(valueAt(quotes, 'EU', sword, 3), undefined)
  assert.equal(valueAt(quotes, 'EU', gauntlet, 4), undefined)
  assert.equal(valueAt(undefined, 'EU', gauntlet, 3), undefined)
  for (const bad of [
    [],
    [row, row],
    [{ ...row, id: 715001 }],
    [{ ...row, sid: 18, minEnhance: 0, maxEnhance: 7 }],
    [{ ...row, minEnhance: 17 }],
    [{ ...row, maxEnhance: 19 }],
    [{ ...row, basePrice: 0 }],
    [{ ...row, basePrice: -1 }],
    [{ ...row, basePrice: 0.5 }],
    [{ ...row, sid: -1 }],
    [{ ...row, basePrice: NaN }],
    [null],
  ]) {
    assert.equal(valueAt(parse(bad), 'EU', gauntlet, 3), undefined)
  }
  for (const bad of [{ region: 'NA' }, { source: ' ' }, { asOf: -1 }, { asOf: Infinity }, { data: {} }, { data: null }])
    assert.equal(readItemQuotes({ ...fixture, ...bad }, 'EU', 715017), undefined)
})

test('the exact weapon survives links, plan v1, backups and roll history with no inventory fields', () => {
  for (const piece of blackstar) {
    const step = stepFor(piece, 4)
    const upgrade = stagePreset(piece, step, undefined, 3)
    const link = linkedEquipment(new URLSearchParams({ gear: piece.id, target: '4' }))
    assert.equal(link.piece, piece)
    const doc = documentFor(
      [{ ...upgrade, label: 'Private', cls: 'Private', settings: { ...upgrade.settings, label: 'Private' } }],
      'upgrade',
    )
    assert.equal(doc.version, 1)
    assert.equal(JSON.stringify(doc).includes('Private'), false)
    const shared = readDocument(doc)
    assert.deepEqual(shared.upgrades[0], upgrade)
    assert.equal(describeUpgrade(shared.upgrades[0]).piece, piece)
    assert.equal(describeUpgrade(shared.upgrades[0]).pityId, 'blackstar-4')
    const plan = appendUpgrades(emptyPlan, [upgrade])
    assert.deepEqual(enhanceEntries['enhance.plan.EU'].parse(plan), plan)
    const settings = upgrade.settings
    const presets = [{ id: 'one', name: 'Setup', settings }]
    assert.deepEqual(enhanceEntries['enhance.presets'].parse(presets), presets)
    const trial = trialFor(upgrade, () => ({ value: 5, source: 'Manual', missing: [] }))
    const [attempt] = simulate(trial, 1, () => 0.5).events
    const event = {
      ...attempt,
      gear: piece.id,
      rank: 4,
      id: 1,
      material: step.material,
      count: step.count,
      region: 'EU',
      setup: settings,
    }
    const session = { ...initialSession, settings, entries: [event] }
    assert.deepEqual(enhanceEntries['enhance.session.EU'].parse(session), session)
    assert.equal(historyTargets([event])[1].label, rankName(piece, 4) + ' ' + piece.name)
    assert.ok(historyCSV([event]).includes(piece.name))
    assert.ok(enhanceEntries['enhance.cron'].safeParse({ id: piece.id, rank: 4, owned: 100, attempts: 5 }).success)
  }
  for (const bad of [
    'blackstar-item-0',
    'blackstar-item-10010',
    'blackstar-item-715017',
    'blackstar-item-999999',
    'blackstar-item-__proto__',
  ]) {
    assert.equal(linkedEquipment(new URLSearchParams({ gear: bad, target: '5' })), undefined)
    assert.equal(
      readDocument({
        kind: 'enhance-plan',
        part: 'upgrade',
        version: 1,
        upgrades: [{ settings: { ...initialSession.settings, gear: bad }, pity: 0 }],
      }),
      null,
    )
  }
})
