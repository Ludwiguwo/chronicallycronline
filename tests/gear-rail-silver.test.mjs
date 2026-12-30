import test from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'

const { blankBuild, templateBuild } = await import('../src/features/gear/build.ts')
const { railRequests, railSilver, compactSilver } = await import('../src/features/gear/railSilver.ts')
const { equipment, marketId, pieceByKey, reforgeIcon } = await import('../src/features/gear/equipment.ts')
const { bill, emptyPrices, subtotal } = await import('../src/features/gear/pricing.ts')
const { crystalIconId } = await import('../src/features/gear/crystals.ts')

const blank = () => blankBuild('Build #1', 'id')
const weaponMaterials = '8411,16001,44195,65319,767102,767337,767346,820934'
const kharazadMaterials = weaponMaterials + ',820979'
const regionalStacks = {
  820934: 37_800_000,
  16001: 129_000,
  8411: 56_000_000,
  65319: 1_080_000_000,
  767102: 540_000_000,
  767337: 2_160_000_000,
  767346: 1_620_000_000,
}
const row = (result, key) => result.groups.flatMap((g) => g.items).find((item) => item.key === key)
test('a session alone has no equipment value and no price requests', () => {
  const b = blank()
  b.session.ids = [9692, 795]
  assert.deepEqual(railRequests(b), { basic: '', variants: '' })
  const result = railSilver(b, emptyPrices)
  assert.equal(result.empty, true)
  assert.deepEqual(result.shares, [])
  assert.deepEqual(
    result.groups.map((g) => g.items.length),
    [3, 4, 6, 2, 1],
  )
  assert.deepEqual([0, 5_200_000, 450_000_000, 8_200_000_000, 1_010_000_000_000].map(compactSilver), [
    '0',
    '5.2 M',
    '450.0 M',
    '8.20 B',
    '1.01 T',
  ])
})

test('market variants, Caphras, overrides and all item subtotals reconcile with the project shopping list', () => {
  const b = blank()
  b.gear = {
    main: { key: 'bs-main', level: 5 },
    helmet: { key: 'labreska', level: 3 },
    ring1: { key: 'kh-ring', level: 4, price: 0, cup: 820975 },
    ring2: { key: 'kh-ring', level: 4, price: 1200 },
  }
  b.artifacts = ['kabua', '']
  b.stones = [758003, 758003, 0, 0]
  b.crystals[0] = 15741
  const book = {
    prices: { 742269: 4120, 758003: 2, 15741: 120, 820975: 50 },
    variants: { '715001:20': 19400, '719897:3': 18800 },
  }
  const result = railSilver(b, book)
  assert.deepEqual(railRequests(b), { basic: '4998,8411,15741,16001,16004,44195,65319,715001,719897,721003,742269,758003,767102,767337,767346,820934,820975', variants: '715001,719897' })
  assert.equal(result.total, subtotal(bill(b, book)).value)
  assert.equal(result.missing, 0)
  assert.deepEqual(
    result.groups.map((g) => [g.name, g.total]),
    [
      ['Weapons', 19400],
      ['Armors', 18800],
      ['Accessories', 1250],
      ['Artifacts', 4124],
      ['Other', 0],
    ],
  )
  assert.equal(row(result, 'ring1').badge, 'SET')
  assert.equal(result.preset.total, 120)
  assert.equal(row(result, 'ring1').mark, 'IV')
  assert.equal(row(result, 'ring1').total, 50)
  assert.equal(row(result, 'ring2').total, 1200)
  assert.equal(row(result, 'helmet').icon, 719897)
  assert.equal(row(result, 'helmet').name, "Labreska's Helmet")
  assert.equal(row(result, 'main').mark, 'V')
  assert.equal(row(result, 'main').badge, 'MKT')
  assert.equal(row(result, 'artifact0').lines.length, 3)
  assert.ok(Math.abs(result.shares.reduce((n, s) => n + s.percent, 0) - 100) < 1e-8)
  const missing = railSilver(b, emptyPrices)
  assert.equal(missing.total, 1200)
  assert.equal(missing.missing, 7)
  assert.equal(row(missing, 'ring2').missing, 0)
  b.gear.main = { key: 'bs-main', level: -1 }
  assert.equal(row(railSilver(b, { ...book, variants: { '715001:15': 18 } }), 'main').total, 18)
  b.gear.main = { key: 'kzarka', level: 5, caphras: 2, price: 1 }
  const cap = railSilver(b, { ...book, manual: { caphras: 2 } })
  assert.equal(row(cap, 'main').lines.length, 2)
  assert.ok(row(cap, 'main').total > 1)
})

test('only market IDs enter quote requests for bound art, stones and heralding reforms', () => {
  const b = blank()
  b.artifacts = ['marsh-meleeAp', 'kabua-h']
  b.stones = [758019, 0, 758219, 0]
  b.crystals[17] = -10
  const requests = railRequests(b)
  assert.equal(requests.basic, '742269,758019,758219,821251')
  const book = {
    prices: { 758019: 5_200_000, 758219: 97_000_000, 742269: 4_140_000_000, 821251: 3_100_000_000 },
    variants: {},
  }
  const result = railSilver(b, book)
  assert.equal(row(result, 'artifact0').icon, 91000004)
  assert.equal(row(result, 'artifact0').total, 5_200_000)
  assert.equal(row(result, 'artifact1').icon, 91000001)
  assert.equal(row(result, 'artifact1').badge, 'RFM')
  assert.equal(compactSilver(row(result, 'artifact1').total), '7.34 B')
  assert.equal(result.preset.items[0].icon, crystalIconId(-10))
  assert.equal(result.preset.items[0].missing, 1)
  assert.equal(result.missing, 1)
  assert.ok(!requests.basic.includes(String(crystalIconId(-10))))
})

test('Sovereign uses regional Blackstar listings for the same hand and manual material costs', () => {
  const b = blank()
  b.gear.awake = { key: 'sov-awake', level: 2 }
  const requests = railRequests(b)
  assert.equal(requests.basic, weaponMaterials)
  const ids = requests.variants.split(',').map(Number)
  assert.equal(ids.length, 31)
  assert.deepEqual(new Set(ids), new Set(Object.values(pieceByKey.get('bs-awake').models).map(model => model[2])))
  const book = { prices: { 44195: 2_850_000, 820934: 37_800_000 }, variants: { '731101:20': 18_100_000_000 } }
  const result = railSilver(b, book)
  const awake = row(result, 'awake')
  assert.equal(awake.badge, 'ENH')
  assert.equal(awake.lines[0].value, 36_200_000_000)
  assert.equal(awake.lines[1].detail, 'Raw ×1 / Cron ×1')
  assert.ok(awake.total > 36_200_000_000)
  assert.equal(result.missing, 0)
  assert.equal(railSilver(b, { ...book, manual: { primordial: 0, memory: 0, cron: 0 } }).total, 36_200_000_000)
  assert.equal(railSilver(b, { ...book, prices: {} }).missing, 2)
  b.gear.awake = { key: 'sov-awake', level: 2, price: 0 }
  assert.equal(railSilver(b, book).total, 0)
  assert.equal(railSilver(b, book).missing, 0)
  b.cls = 'Ranger'
  b.gear.awake = { key: 'sov-awake', level: 0 }
  assert.equal(railRequests(b).variants, requests.variants)
  assert.ok(ids.includes(marketId(pieceByKey.get('bs-awake'), b.cls)))
})

test('Kharazad and Ekleta exchange quotes start from the matching Deboreka accessory and stage', () => {
  const b = blank()
  const book = {
    prices: { 44195: 2_850_000, 820979: 68_500_000 },
    variants: { '12094:4': 15_000_000_000, '12094:5': 72_500_000_000 },
  }
  b.gear.ring1 = { key: 'kh-ring', level: 4 }
  assert.deepEqual(railRequests(b), { basic: '', variants: '' })
  assert.equal(railSilver(b, book).empty, true)
  for (const [key, level, base, stage] of [
    ['kh-ring', 5, 15, 'TET'],
    ['kh-ring', 9, 72.5, 'PEN'],
    ['ek-ring', 0, 72.5, 'PEN'],
  ]) {
    b.gear.ring1 = { key, level }
    assert.deepEqual(railRequests(b), {
      basic: level === 9 || key==='ek-ring' ? kharazadMaterials : '',
      variants: '12094',
    })
    const piece = row(railSilver(b, book), 'ring1')
    assert.equal(piece.badge, 'ENH')
    assert.equal(piece.total, base * 1e9)
    assert.equal(piece.lines[0].detail, stage + ' Deboreka Ring')
    assert.equal(piece.lines.length, 1)
  }
  b.gear.ring1 = { key: 'kh-ring', level: 8 }
  assert.deepEqual(railRequests(b), { basic: kharazadMaterials, variants: '12094' })
  assert.equal(row(railSilver(b, book), 'ring1').lines[1].detail, 'Cron')
  b.gear.ring1 = { key: 'kh-ring', level: 10 }
  assert.deepEqual(railRequests(b), { basic: kharazadMaterials, variants: '12094' })
  assert.equal(railSilver(b, book).missing, 0)
  assert.match(row(railSilver(b,book),'ring1').lines[1].detail,/Excludes Dawn Black Stone/)
  assert.equal(railSilver(b, { ...book, manual: { dawnStone: 0, cron: 0, memory: 0, dawn: 0 } }).total, 15_000_000_000)
  b.gear.ring1 = { key: 'ek-ring', level: 1 }
  assert.deepEqual(railRequests(b), {
    basic: '4918,8411,16001,44195,65319,721003,767102,767337,767346,820934,820979,821423',
    variants: '12094',
  })
  for (const [slot, part, id] of [
    ['ring1', 'ring', 12094],
    ['ear2', 'ear', 11882],
    ['necklace', 'necklace', 11653],
    ['belt', 'belt', 12276],
  ]) {
    b.gear = { [slot]: { key: 'kh-' + part, level: 9 } }
    assert.equal(railRequests(b).variants, String(id))
  }
})

test('stack prices change estimated enhancement cost and can make a longer exchange route cheaper', () => {
  const b = blank()
  b.gear.awake = { key: 'sov-awake', level: 9 }
  const book = {
    prices: { ...regionalStacks, 44195: 2_850_000, 820979: 68_500_000 },
    variants: { '731101:20': 18_100_000_000, '12094:4': 15_000_000_000, '12094:5': 72_500_000_000 },
  }
  const snapshot = structuredClone(book)
  // The public builder reported 961.19 B with the same material prices.
  const baseline = railSilver(b, book)
  assert.equal(compactSilver(baseline.total), '961.19 B')
  const freeStacks = { black: 0, despair: 0, origin: 0, faint: 0, refined: 0, resplendent: 0 }
  const cheap = railSilver(b, { ...book, manual: freeStacks })
  assert.ok(cheap.total < baseline.total)
  assert.equal(compactSilver(cheap.total), '759.50 B')
  b.gear = { ring1: { key: 'kh-ring', level: 9 } }
  const normal = row(railSilver(b, book), 'ring1')
  assert.equal(normal.lines[0].detail, 'PEN Deboreka Ring')
  const owned = row(railSilver(b, { ...book, manual: { cron: 0 } }), 'ring1')
  assert.equal(owned.lines[0].detail, 'TET Deboreka Ring')
  assert.ok(owned.total < normal.total)
  assert.deepEqual(book, snapshot)
})

test('each base Edana armor uses the corresponding TET armor quote without consuming a PRI upgrade', () => {
  const b = blank()
  const variants = {}
  for (const [slot, id, price] of [
    ['helmet', 719897, 75],
    ['chest', 719898, 70.5],
    ['gloves', 719899, 82],
    ['shoes', 719900, 79],
  ]) {
    b.gear[slot] = { key: 'edana-' + slot, level: 0 }
    variants[id + ':4'] = price * 1e9
  }
  assert.deepEqual(railRequests(b), { basic: '', variants: '719897,719898,719899,719900' })
  const book = { prices: {}, variants }
  const result = railSilver(b, book)
  assert.equal(result.total, 306_500_000_000)
  assert.equal(result.missing, 0)
  b.gear.helmet.level = 1
  const cost = row(railSilver(b, { ...book, manual: { edana: 1, memory: 1 } }), 'helmet')
  assert.equal(cost.lines[1].detail, 'Raw')
  assert.equal(cost.missing, 0)
  assert.ok(cost.total > 75_000_000_000)
})

test('reformed alternative catalog entries are priced from the base plus each material once', () => {
  const b = blank()
  b.gear.alchemy = { key: 'exalted', level: 0 }
  b.gear.main = {
    key: equipment.find((g) => g.name === 'Fiery Sovereign Longsword').key,
    level: 0,
    reforges: [0, 1, 11],
  }
  const requests = railRequests(b)
  assert.deepEqual(new Set(requests.variants.split(',').map(Number)), new Set(Object.values(pieceByKey.get('bs-main').models).map(model => model[2])))
  assert.equal(requests.basic, '8421,8432,9771,45332,820953,820954')
  const book = {
    prices: { 8421: 10, 8432: 25, 45332: 120, 9771: 75, 820953: 3, 820954: 5 },
    variants: { '715001:20': 1000 },
  }
  const result = railSilver(b, book)
  assert.equal(row(result, 'alchemy').total, 155)
  assert.equal(row(result, 'main').badge, 'RFM')
  assert.equal(row(result, 'main').total, 2083)
  assert.equal(row(result, 'main').missing, 1)
  assert.equal(reforgeIcon(1), 820953)
  assert.equal(reforgeIcon(11), 821259)
})

test('an enhanced template with incomplete market data retains only known values and finite group shares', () => {
  for (const name of ['sovereign', 'edana', 'edania']) {
    const b = templateBuild(name)
    const result = railSilver(b, emptyPrices)
    assert.equal(result.empty, false)
    assert.ok(result.missing > 0)
    assert.ok(result.shares.every((s) => Number.isFinite(s.percent)))
    assert.equal(
      result.total,
      result.groups.reduce((n, g) => n + g.total, result.preset.total),
    )
  }
})

test('heart reforms use the matching ranked stone or the outer fragment set, with separate Protection quotes', () => {
  const b = blank()
  for (const [name, ids] of [
    ["Shining Vell's Heart", [45232, 45332]],
    ["Splendid Vell's Heart", [45228, 45332]],
    ["Resplendent Khan's Heart: Protection", [45256, 45513]],
    ["Splendid Khan's Heart: Protection", [45260, 45513]],
    ["Shining Khan's Heart: Destruction", [45232, 45503]],
    ["Blessed Splendid Vell's Heart", [8421, 45332]],
    ["Exalted Shining Khan's Heart: Protection", [8421, 8432, 45513]],
    ['Blessed Splendid Alchemy Stone of Destruction', [8421, 45228]],
    ['Exalted Shining Alchemy Stone of Protection', [8421, 8432, 45264]],
  ]) {
    b.gear.alchemy = { key: equipment.find((g) => g.name === name).key, level: 0 }
    assert.deepEqual(railRequests(b), { basic: ids.join(','), variants: '' }, name)
    const book = { prices: Object.fromEntries(ids.map((id) => [id, 1])), variants: {} }
    const item = row(railSilver(b, book), 'alchemy')
    assert.equal(item.total, ids.length, name)
    assert.equal(item.missing, 0, name)
    assert.equal(item.badge, 'RFM', name)
  }
})

test('guest price controls reproduce Edana, Kharazad, Ekleta and Sovereign quotes at matching inputs',()=>{
  const book={
    prices:{...regionalStacks,820934:38900000,44195:2720000,721003:885000,820979:68000000,4918:4920000,821423:515000000},
    variants:{'715001:20':18900000000,'719897:4':75e9,'12094:4':15e9,'12094:5':72.5e9},
  }
  for(const [slot,key,levels] of [
    ['helmet','edana-helmet',[75,75.07,81.64,91.99,107.47,131.10,191.35,280.76,409.90,714.23]],
    ['main','sov-main',[37.80,37.95,40.92,48.64,66.84,101.56,166.66,273.95,476.68,963.46]],
    ['ring1','kh-ring',[0,0,0,0,0,15,34.91,67.79,122.01,72.50,258.69]],
    ['ring1','ek-ring',[72.50,85.68,102.98,125.96,156.59,194.30,243,303.54,380.55,507.19,701.78]],
  ]){
    const b=blank()
    for(const [level,expected] of levels.entries()){
      b.gear[slot]={key,level}
      const {total,missing}=railSilver(b,book)
      assert.equal(missing,0)
      assert.equal((total/1e9).toFixed(2),expected.toFixed(2),key+' '+level)
    }
  }
  const b=blank()
  b.gear.helmet={key:'edana-helmet',level:10}
  assert.equal(compactSilver(railSilver(b,book).total),'1.21 T')
  assert.ok(railSilver(b,{...book,manual:{edana:100e6}}).total>railSilver(b,book).total)
  b.gear={ring1:{key:'ek-ring',level:0}}
  const own={...book,manual:{cron:0,memory:0,dawn:0}}
  assert.equal(railSilver(b,own).total,15e9)
})
