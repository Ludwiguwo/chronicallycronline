import { test } from 'node:test'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import 'tsx/esm'
const { comparisonBands } = await import('../src/features/gear/comparisonZones.ts')
const {
  areas,
  areaByName,
  areaProjection,
  areaTarget,
  bandStatus,
  capRows,
  initialTarget,
  damageBonuses,
  project,
  relativeDamage,
  speciesNames,
  speciesPower,
  zones,
} = await import('../src/features/gear/combat.ts')
const { calculate, templateBuild } = await import('../src/features/gear/build.ts')
const { scenarioSchema } = await import('../src/features/gear/validation.ts')

test('each public AP band has unambiguous thresholds and maintains the grind tracker guide when available', () => {
  assert.equal(comparisonBands.length, 105)
  assert.equal(areaByName.size, areas.length)
  for (const z of zones) assert.equal(areaByName.get(z.name).zone, z, z.name)
  for (const band of comparisonBands) {
    const a = areaByName.get(band.name)
    assert.equal(a.band, band, band.name)
    assert.ok(band.initial > 0 && band.cap > band.initial)
    assert.ok(band.carry > 0 && band.carry <= 100)
    assert.ok(Object.hasOwn(speciesNames, band.species))
    if (a.zone?.cap) assert.equal(a.zone.cap, band.cap, band.name)
    const t = areaTarget(initialTarget(), a)
    assert.equal(t.species, band.species)
    assert.equal(t.cap, band.cap)
    assert.equal(t.carry, band.carry)
    assert.ok(scenarioSchema.safeParse(t).success)
    assert.equal(bandStatus(band.initial - 1, a), 'low')
    assert.equal(bandStatus(band.initial, a), 'doable')
    assert.equal(bandStatus(band.initial + 1, a), 'doable')
    assert.equal(bandStatus(band.cap, a), 'doable')
    assert.equal(bandStatus(band.cap + 1, a), 'achieved')
  }
  assert.equal(areaByName.get('[Elvia] Hexe Sanctuary').band.cap, 1130)
  assert.equal(areaByName.get('Event Horizon').zone.cap, undefined)
  assert.equal(areaByName.get('Event Horizon').cap, 2600)
  assert.equal(areaByName.get('Event Horizon').zone.ap, 420)
  assert.equal(initialTarget().species, 'demi')
  assert.equal(initialTarget(true).species, 'normal')
})
test('every local zone icon and species emblem has a real file and the correct format', async () => {
  const directory = new URL('../public/gear/zones/', import.meta.url)
  const expected = new Set(comparisonBands.flatMap((z) => (z.art ? [z.art.split('/').at(-1)] : [])))
  assert.equal(expected.size, 92)
  assert.equal(comparisonBands.filter((z) => !z.art).length, 10)
  assert.ok(comparisonBands.filter((z) => !z.art).every((z) => z.label.endsWith('C8/C9/C10')))
  assert.ok(expected.has('44266_d.webp'))
  assert.ok(expected.has('44519_2.webp'))
  for (const k of Object.keys(speciesNames)) expected.add(k + '.png')
  assert.deepEqual(new Set(await readdir(directory)), expected)
  for (const name of expected) {
    const data = await readFile(new URL(name, directory))
    assert.ok(data.length > 100, name)
    if (name.endsWith('.png')) {
      assert.equal(data.subarray(0, 8).toString('hex'), '89504e470d0a1a0a', name)
      assert.ok(data.readUInt32BE(16) > 0 && data.readUInt32BE(20) > 0, name)
    } else {
      assert.equal(data.subarray(0, 4).toString(), 'RIFF', name)
      assert.equal(data.subarray(8, 12).toString(), 'WEBP', name)
      assert.equal(data.readUInt32LE(4) + 8, data.length, name)
    }
  }
})
test('zone balances keep their sign and compare thresholds before rounding down the displayed AP', async () => {
  const {observations}=JSON.parse(await readFile(new URL('../docs/sources/gear-cap-inputs.json',import.meta.url)))
  const b=templateBuild('empty')
  const t=initialTarget()
  const s=calculate(b)
  assert.equal(observations.length,15)
  for(const [extra,displayed,diff,status] of observations){
    const [row]=capRows(b,t,s,extra,{query:'Protty Cave'})
    assert.equal(row.raw,53+extra)
    assert.equal(Math.floor(row.raw),displayed)
    assert.equal(Math.floor(row.raw)-row.area.cap,diff)
    assert.equal(row.status,status)
    assert.ok(row.effective>=0)
    assert.equal(project(b,areaTarget(t,row.area),s,extra,'zoneAP').raw,row.raw)
  }
  assert.equal(project(b,t,s,-999).raw,0)
  assert.equal(speciesPower(b,t,s,-999,'damageAP').monster,0)
})

test('favorites, guide filters, selected-species overrides and additional AP have independent effects', () => {
  const b = templateBuild('empty')
  b.extra = { main: 190, awake: 220, monster: 800, demi: 7, kama: 15, species: 5 }
  const s = calculate(b)
  const t = { ...initialTarget(), species: 'kama', otherWeapon: 30, favorites: ['Honglim Base', 'Protty Cave'] }
  const power = speciesPower(b, t, s, 50)
  assert.equal(power.monster, s.pve - 9 + 50)
  assert.equal(power.normal, power.monster + 5)
  assert.equal(power.demi, power.normal + 7)
  const all = capRows(b, t, s, 50)
  assert.equal(all.length, areas.length)
  assert.equal(all[0].starred, true)
  const headings = all.map((row) => row.group).filter((g, i, all) => !i || g !== all[i - 1])
  assert.equal(headings.length, new Set(headings).size)
  const selected = all.find((row) => row.area.name === t.zone)
  assert.equal(selected.raw, power.kama)
  assert.equal(selected.effective, project(b, t, s, 50).effective)
  assert.ok(capRows(b, t, s, 50, { query: 'Kamasylvian' }).some((row) => row.area.name === t.zone))
  assert.deepEqual(
    capRows(b, t, s, 50, { onlyFavorites: true, order: 'name' }).map((r) => r.area.name),
    ['Honglim Base', 'Protty Cave'],
  )
  assert.deepEqual(
    capRows(b, t, s, 50, { query: 'Aakman dehkia' }).map((r) => r.area.name),
    ['[Dehkia] Aakman Temple'],
  )
  assert.ok(capRows(b, t, s, 50, { known: true }).every((r) => r.area.cap !== undefined))
  assert.ok(capRows(b, t, s, 50, { status: 'low' }).every((r) => r.area.band && r.raw <= r.area.band.initial))
  const strong = templateBuild('edania')
  const ready = capRows(strong, t, calculate(strong), 0, { ready: true })
  assert.ok(ready.length)
  assert.ok(ready.every((r) => r.area.zone?.dp && !r.gaps.ap && !r.gaps.dp && !r.gaps.level))
  const sorted = capRows(b, { ...t, favorites: [] }, s, 0, { order: 'cap', descending: true })
  assert.equal(sorted[0].area.cap, Math.max(...areas.map((a) => a.cap ?? 0)))
  assert.equal(sorted.at(-1).area.cap, undefined)
})

// Public blank Warrior, level 60, 53 AP, 100% critical, 0% back attacks.
// Values are the displayed one-decimal change at each setting, or null for
// the low-AP warning. Observed 29 December 2026 on the public PvE calculator.
const examples = [
  [1000, 1050, 0],
  [2400, 2450, 0],
  [200, 300, -20],
  [400, 700, 20],
]
// prettier-ignore
const readings=[
  ["Protty Cave",5.1,2.1,314.4,66],
  ["(OLD) Sycraia (Upper)",6.5,2.3,null,152.5],
  ["(OLD) Sycraia (Lower)",0.6,0.5,null,288.5],
  ["Sycraia Abyssal Ruins (Upper)",24.9,0.7,null,null],
  ["Sycraia Abyssal Ruins (Lower)",null,0.8,null,null],
  ["Biraghi Den",0.6,0.5,null,322.6],
  ["Altar Imp Habitat",0.6,0.5,null,322.6],
  ["Castle Ruins",0.7,0.6,null,461.5],
  ["Swamp Fogan Habitat",0.7,0.6,null,null],
  ["Swamp Naga Habitat",0.7,0.6,null,null],
  ["Orc Camp",0.9,0.7,null,null],
  ["Bloody Monastery",1.2,0.9,null,null],
  ["Traitor's Graveyard",5.6,2.2,154.8,92.4],
  ["Vessel of Inquisition",0.6,0.5,null,270.3],
  ["Vessel of Inquisition Pillars",0.6,0.5,null,270.3],
  ["Saunil Camp",1.2,0.9,null,null],
  ["Padix Island",0.5,0.5,null,288.5],
  ["Rhutum Outstation",1.3,0.9,null,null],
  ["Abandoned Monastery",0.5,0.4,null,288.5],
  ["Primal Giant Post",0.9,0.7,null,null],
  ["Hexe Sanctuary",27.5,0.8,null,null],
  ["[Dehkia] Cyclops Land",37.6,0.8,null,null],
  ["Quint Hill",null,0.8,null,null],
  ["Star's End",null,0.9,null,null],
  ["Kratuga Ancient Ruins",0.5,0.5,null,188.7],
  ["Desert Naga Temple",5.3,2.1,80.8,78.8],
  ["Titium Valley",5.3,2.1,80.8,78.8],
  ["Bashim Base",5.3,2.1,80.8,78.8],
  ["Gahaz Bandit's Lair",5.4,2.1,99.7,83.9],
  ["Crescent Shrine",5.4,2.1,97,83.3],
  ["Cadry Ruins",5.3,2.1,91.9,82],
  ["Waragon Nest",4.2,1.9,28,48.9],
  ["Centaurus Herd",6,2.2,null,114.6],
  ["Basilisk Den",5.6,2.2,1460,93],
  ["Roud Sulfur Mine",6.2,2.3,null,125.6],
  ["Pila Ku Jail",6.2,2.3,null,125.6],
  ["Aakman Temple",5.8,2.2,null,165.4],
  ["Hystria Ruins",0.6,0.5,null,254.2],
  ["[Dehkia] Aakman Temple",27.9,0.8,null,null],
  ["[Dehkia] Hystria Ruins",27.9,0.8,null,null],
  ["[Dehkia] Roud Sulfur Mine",27.9,0.8,null,null],
  ["[Dehkia] Pila Ku Jail",27.3,0.8,null,null],
  ["[Dehkia] Crescent Shrine",null,0.8,null,null],
  ["[Dehkia] Cadry Ruins",null,0.9,null,null],
  ["Gavinya Coastal Cliff",null,1,null,null],
  ["Polly's Forest",5.4,2.1,106.3,84.6],
  ["Fadus Habitat",1.4,1,35.8,8.9],
  ["Manshaum Forest",6.6,2.3,null,165.7],
  ["Tooth Fairy Forest",6.8,2.3,null,181.5],
  ["Mirumok Ruins",0.9,0.7,null,78.5],
  ["Gyfin Rhasia Temple",0.5,0.5,null,272.7],
  ["Ash Forest",27.3,0.8,null,null],
  ["[Dehkia] Ash Forest",null,0.8,null,null],
  ["[Dehkia II] Ash Forest",null,0.8,null,null],
  ["Gyfin Rhasia Underground",null,0.8,null,null],
  ["[Dehkia] Mirumok Ruins",null,0.9,null,null],
  ["[Dehkia] Gyfin Rhasia Temple (Upper)",null,0.9,null,null],
  ["Tshira Ruins",5.4,2.1,99.7,83.9],
  ["Blood Wolf Settlement",6,2.2,null,114.6],
  ["Sherekhan (Day)",6.2,2.3,null,125.6],
  ["Sherekhan (Night)",5.2,2.1,454.5,83.5],
  ["Thornwood Forest",0.6,0.5,null,254.2],
  ["Tunkuta",0.5,0.5,null,288.5],
  ["Olun's Valley",0.9,0.7,null,null],
  ["Crypt of Resting Thoughts",27.3,0.8,null,null],
  ["[Dehkia] Tunkuta",38.5,0.8,null,null],
  ["[Dehkia] Thornwood Forest",37.9,0.8,null,null],
  ["[Dehkia] Olun's Valley",null,0.8,null,null],
  ["[Dehkia II] Olun's Valley",null,0.8,null,null],
  ["[Elvia] Orzekea",null,0.8,null,null],
  ["Murrowak's Labyrinth",0.6,0.5,null,576.9],
  ["Winter Tree Fossil (280ap)",0.9,0.7,null,null],
  ["Jade Starlight Forest",null,0.8,null,null],
  ["Golden Pig King C8/C9/C10",19.6,3,null,null],
  ["Odoksini C8/C9/C10",19.6,3,null,null],
  ["Apex Changui C8/C9/C10",19.6,3,null,null],
  ["Bari C8/C9/C10",19.6,3,null,null],
  ["Songakshi C8/C9/C10",19.6,3,null,null],
  ["Bamboo Legion Lieutenant C8/C9/C10",19.6,3,null,null],
  ["Sangoon C8/C9/C10",19.6,3,null,null],
  ["Gumiho C8/C9/C10",19.6,3,null,null],
  ["Duoksini C8/C9/C10",19.6,3,null,null],
  ["Imoogi C8/C9/C10",19.6,3,null,null],
  ["Honglim Base",12.7,0.7,null,null],
  ["Dokkebi Forest",null,0.8,null,null],
  ["Fortunate Golden Pig Cave",null,0.8,null,null],
  ["Unlucky Golden Pig Cave",null,0.8,null,null],
  ["Yzrahid Highlands",null,1.5,null,null],
  ["City of the Dead",null,1.6,null,null],
  ["Tungrad Ruins",null,1.7,null,null],
  ["Darkseeker's Retreat",null,0.8,null,null],
  ["Aetherion Castle",null,0.8,null,null],
  ["Nymphamare Castle",null,0.8,null,null],
  ["Orbita Castle",null,0.9,null,null],
  ["(Great Red Sea) Dark Energy Floodlands",null,0.9,null,null],
  ["(Orbita) Dark Energy Floodlands",null,0.9,null,null],
  ["(Zephyros) Dark Energy Floodlands",null,0.9,null,null],
  ["Tenebraum Castle",null,0.9,null,null],
  ["Zephyros Castle",null,0.9,null,null],
  ["Aphrodon Temple",null,0.8,null,null],
  ["Hermesia Castle",null,0.8,null,null],
  ["Magaia Temple",null,0.8,null,null],
  ["Aresion Temple",null,13.3,null,null],
  ["Scales of Judgment",null,13.3,null,null],
  ["Event Horizon",null,34.2,null,null],
]
test('paired PvE projections match 420 sampled public results including low AP, high AP and signed debuff adjustments', () => {
  const b = templateBuild('empty')
  const s = calculate(b)
  assert.equal(s.pve, 53)
  assert.equal(readings.length, comparisonBands.length)
  for (const [name, ...results] of readings) {
    const z = areas.find((x) => x.label === name && x.band)
    assert.ok(z, name)
    for (const [i, [left, right, dr]] of examples.entries()) {
      const side = (extraAP) => areaProjection(b, initialTarget(), z, s, { critical: 100, back: 0, extraAP }, 20, dr)
      const x = side(left),
        y = side(right)
      const value = x.tooLow || y.tooLow ? null : Number(relativeDamage(x.index, y.index).toFixed(1))
      assert.equal(value, results[i], name + ' · ' + examples[i])
    }
  }
  assert.equal(relativeDamage(0, 15), undefined)
})
test('PvE critical and back multipliers, cap boundaries and DR overrides remain independent', () => {
  const b = templateBuild('empty')
  const t = initialTarget(),
    s = calculate(b),
    a = areaByName.get('[Dehkia] Aakman Temple')
  const side = (raw, critical = 100, back = 0, shred = 20) =>
    areaProjection(b, t, a, s, { critical, back, extraAP: raw - s.pve }, shred)
  assert.equal(side(891).tooLow, true)
  assert.equal(side(892).tooLow, false)
  assert.equal(side(893).index, 38)
  assert.equal(side(893, 100, 0, 0).index, 34)
  assert.equal(side(1132).index, 516)
  assert.ok(Math.abs(side(1133).index - 516.1) < 1e-8)
  const base = side(1053)
  const target = areaProjection(b, { ...t, dr: 50 }, a, s, { critical: 100, back: 0, extraAP: 1000 }, 20, 5)
  assert.equal(target.dr, 25)
  assert.equal(relativeDamage(base.index, side(1053, 0).index), -50)
  assert.equal(relativeDamage(base.index, side(1053, 100, 100).index), 50)
  assert.equal(relativeDamage(base.index, side(1053, 50, 50).index), -6.25)
})

// Public guest ordering at 853 AP. The checks include cross-region ties.
const guestOrders = {
  'AP left+': '502cf55fab9ade49e56448cfe58007a233b59abf8249590c78ee78920b8de15b',
  'AP left-': 'a8539904d524be15f581e48ce69222475549818df4c5168eb274812b86ff5d80',
  'Name+': '140474f2443c0e8d6342ee274d84c9a1422ce3fa8920650ffc81f9d297457544',
  'Name-': 'abd59d5ffc9bfcae4dbd2752c07599ad17703c79264a718e28b6b4c852f5c776',
  'Region+': 'cdad3e0286a21ef702601304b047d6734e610a131909b728de152ad0b312de83',
  'Region-': '2121e7d95cc23857dcb034b9c8644a406346704126874cfd524c7545554faa00',
  'Softcap+': '7bb05e7c2b118a95df76dff8c87982c83cd1a98ba1f0eecf7f9bfd70b956e148',
  'Softcap-': '4809b702223a4ac345ba8b4db840abaa3e871b61c17d32cf554a94807a8d4f45',
}
test('the 105 visible monster zones keep the comparison order in both directions and allow combined status filters', async () => {
  const { createHash } = await import('node:crypto')
  const b = templateBuild('empty'),
    s = calculate(b),
    t = initialTarget()
  const rows = (filter) => capRows(b, t, s, 800, { bandsOnly: true, ...filter })
  for (const [key, order] of Object.entries({ Region: 'region', Name: 'name', Softcap: 'cap', 'AP left': 'gap' })) {
    for (const descending of [false, true]) {
      const names = rows({ order, descending }).map((row) => row.area.label)
      assert.equal(names.length, 105)
      const hash = createHash('sha256').update(JSON.stringify(names)).digest('hex')
      assert.equal(hash, guestOrders[key + (descending ? '-' : '+')], key)
    }
  }
  assert.equal(rows({ statuses: [] }).length, 105)
  const doable = rows({ statuses: ['doable'] })
  const low = rows({ statuses: ['low'] })
  const both = rows({ statuses: ['low', 'doable'] })
  assert.equal(both.length, doable.length + low.length)
  assert.ok(both.every((row) => row.status !== 'achieved'))
})

test('paired PvE uses final critical chance and inclusive damage bonuses in all 1,260 equipped public results', async () => {
  const { observations } = JSON.parse(
    await readFile(new URL('../docs/sources/gear-pve-checks.json', import.meta.url), 'utf8'),
  )
  const b = templateBuild('empty'),
    s = calculate(b),
    t = initialTarget()
  const base = speciesPower(b, t, s, 0, 'damageAP').monster
  const sorted = areas.filter((a) => a.band).sort((a, b) => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0))
  assert.equal(sorted.length, 105)
  const summary = ([, special, critDmg, back, crit]) => ({ ...s, stats: { ...s.stats, special, critDmg, back, crit } })
  assert.deepEqual(damageBonuses(summary(observations[0].left)), { critical: 12, back: 10 })
  assert.deepEqual(damageBonuses(summary(observations[0].right)), { critical: 15, back: 5 })
  let total = 0
  for (const { character, left, right, groups } of observations) {
    const l = summary(left),
      r = summary(right)
    for (const [[dr, critL, critR, backL, backR, apL, apR], digest] of groups) {
      const samples = sorted.map((area) => {
        const side = (s, critical, back, ap) =>
          areaProjection(b, t, area, s, { critical, back, extraAP: ap - base }, 20, dr)
        const x = side(l, critL, backL, left[0] + apL),
          y = side(r, critR, backR, right[0] + apR)
        assert.equal(x.crit, critL)
        assert.equal(y.crit, critR)
        const delta = x.tooLow || y.tooLow ? 'Too low AP' : relativeDamage(x.index, y.index).toFixed(1) + '%'
        return [area.label, delta]
      })
      assert.equal(
        createHash('sha256').update(JSON.stringify(samples)).digest('hex'),
        digest,
        character + ' ' + critL + ' ' + critR,
      )
      total += samples.length
    }
  }
  assert.equal(total, 1260)
  assert.equal(project(b, { ...t, critical: 10 }, summary(observations[1].left)).crit, 35)
})
