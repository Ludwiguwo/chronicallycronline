import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
const { planRestore } = await import('../src/lib/backup.ts')
const { emptyDraft } = await import('../src/companion/loot.ts')
const { newSession } = await import('../src/features/grind/session.ts')
const { initialLibrary } = await import('../src/features/gear/build.ts')
const { gear } = await import('../src/features/enhance/gear.ts')
const { emptyTotals, simulate, accumulate } = await import('../src/features/enhance/simulation.ts')
const { standardTasks } = await import('../src/features/boss/checklist.ts')

const exportedAt = '2026-12-28T07:30:00.000Z'
const backup = (data, local = {}, replace = false) =>
  planRestore({ version: 1, exportedAt, data }, local, replace, 'guest')
test('an import honors local saves, restores different preferences and ignores unknown data', () => {
  const incoming = {
    region: 'NA',
    'home.shortcuts': ['/market'],
    'companion.draft.EU': { ...emptyDraft, spot: 'Tshira Ruins' },
    'grind.timer.v1': { startedAt: 100 },
    'other.key': 5,
  }
  const local = { region: 'EU' }
  const plan = backup(incoming, local)
  assert.deepEqual(plan.existing, ['region'])
  assert.deepEqual(plan.skipped, ['grind.timer.v1', 'other.key'])
  assert.deepEqual(
    plan.ready.map(([key]) => key),
    ['home.shortcuts', 'companion.draft.EU'],
  )
  assert.equal(plan.owner, 'guest')
  assert.equal(plan.date, exportedAt)
  assert.equal(backup(incoming, local, true).ready[0][1], 'NA')
  assert.equal(local.region, 'EU')
  assert.equal(backup({ 'home.shortcuts': ['/tools', '/tools'] }).ready.length, 0)
})
test('restoring valid equipment, boss, delivery, mastery and news records round trips their contents', () => {
  const data = {
    'gear.builds.v1': initialLibrary,
    'boss:checklist:EU': standardTasks,
    'market.delivery.EU.cooking': { mastery: 82.5, grade: 5 },
    'market.costs.EU.alchemy': { 44195: { price: 2710000, units: 12 } },
    'enhance.mastery.fishing': { from: 1500, to: 2000 },
    'news.saved': [
      {
        title: 'News',
        url: 'https://www.naeu.playblackdesert.com/en-US/News/',
        date: '2026-12-28',
        category: 'Updates',
      },
    ],
  }
  assert.deepEqual(backup(data).skipped, [])
  assert.deepEqual(JSON.parse(JSON.stringify(Object.fromEntries(backup(data).ready))), JSON.parse(JSON.stringify(data)))
})
test('a session journal is one unit even when split across records', () => {
  const session = { ...newSession('EU'), spot: 'Tshira Ruins' }
  const old = { 'grind.sessions.3': [{ ...session, id: 'old' }] }
  const next = { 'grind.sessions.1': [session] }
  assert.deepEqual(backup(next, old).existing, ['grind.sessions.1'])
  assert.deepEqual(Object.fromEntries(backup(next, old, true).ready), { ...next, 'grind.sessions.3': [] })
  for (const second of [[session], [{ ...session, id: 'x', seconds: 0 }], null]) {
    const rejected = backup({ ...next, 'grind.sessions.2': second }, old, true)
    assert.deepEqual(rejected.skipped, ['grind.sessions.1', 'grind.sessions.2'])
    assert.deepEqual(rejected.ready, [])
  }
})
test('a broken or external resource skips only its record', () => {
  for (const url of [
    'oops',
    'https://naeu.playblackdesert.com.example.org/',
    'data:text/html,test',
    'https://t:t@www.naeu.playblackdesert.com/',
  ]) {
    const plan = backup({ region: 'KR', 'news.saved': [{ title: 'News', category: 'News', date: 'today', url }] })
    assert.deepEqual(plan.skipped, ['news.saved'])
    assert.deepEqual(plan.ready, [['region', 'KR']])
  }
  const bad = {
    'gear.builds.v1': {},
    'boss:checklist:EU': [{ id: 'test' }],
    region: 'XX',
    'companion.draft.NA': { ...emptyDraft, seconds: -10 },
    'market.favorites': [{}],
    constructor: {},
  }
  assert.deepEqual(backup(bad).skipped, Object.keys(bad))
})
test('invalid format, unsupported backup version and storage limits are enforced', () => {
  for (const bad of [{ version: 2, exportedAt, data: {} }, { version: 1, exportedAt: 'bad', data: {} }, null, 1, [{}]])
    assert.throws(() => planRestore(bad, {}, true, 'guest'), /JSON backup/)
  const keys = Object.fromEntries(Array.from({ length: 1200 }, (_, i) => ['test.' + i, 0]))
  assert.throws(() => backup({ ...keys, region: 'EU' }), /limit/)
  assert.throws(() => backup({ region: 'EU' }, keys), /limit/)
  assert.deepEqual(backup({ 'videos.saved': Array(3500).fill('a'.repeat(160)) }).skipped, ['videos.saved'])
})
test('enhancement presets and roll history accept real gear stages and enforce the history region', () => {
  const piece = gear[0],
    step = piece.steps[0]
  const settings = { gear: piece.id, rank: step.target, stack: 100, cron: false, artisan: false, limit: 5 }
  const { events } = simulate(
    { step, stack: 100, pity: 0, protected: false, failGain: 1, artisan: false, cronPrice: 3e6 },
    1,
    () => 1,
  )
  const entry = {
    ...events[0],
    id: 1,
    gear: piece.id,
    rank: step.target,
    region: 'EU',
    material: step.material,
    count: step.count,
  }
  const session = { settings, pity: {}, entries: [entry], totals: accumulate(emptyTotals, events) }
  const data = { 'enhance.session.EU': session, 'enhance.presets': [{ id: 'first', settings, name: 'First' }] }
  assert.deepEqual(Object.fromEntries(backup(data).ready), data)
  assert.deepEqual(backup({ 'enhance.session.NA': session }).skipped, ['enhance.session.NA'])
  assert.deepEqual(
    backup({ 'enhance.presets': [{ id: 'unknown', name: 'Bad', settings: { ...settings, gear: 'bad' } }] }).ready,
    [],
  )
})

test('unfinished and revised private drafts restore with validated metadata', () => {
  const draft = {
    base: 0,
    data: {
      title: 'Work in progress',
      summary: '',
      topic: 'Grinding',
      tool: '',
      art: 'dragon',
      sources: [487],
      sections: [['', '']],
    },
  }
  const id = 'guides.draft.player-aaaabbbb-cccc-dddd-eeee-123456789abc'
  const plan = backup({ 'guides.draft': draft, [id]: { ...draft, base: 100 }, 'guides.draft.invalid': draft })
  assert.deepEqual(
    plan.ready.map(([key]) => key),
    ['guides.draft', id],
  )
  assert.deepEqual(plan.skipped, ['guides.draft.invalid'])
  assert.equal(backup({ 'guides.draft': { ...draft, data: { ...draft.data, art: '../data' } } }).ready.length, 0)
})
test('tracker benchmarks and private display preferences round trip without affecting the active timer',()=>{
 const data={
   'grind.benchmarks.EU': {amount:450,rate:300,tier:'high',archive:true,personal:{'194-450':12345}},
   'grind.sessionBuffs.EU': {pins:['gm1','user-item'],custom:[{id:'user-item',name:'Drop boost',rate:10,amount:0}]},
   'grind.tierLikes':['netherax-comfort'],
   'grind.tierIcons':true,
   'grind.league.priceNotice':true,
 }
 assert.deepEqual(Object.fromEntries(backup(data).ready),data)
 assert.deepEqual(backup({'grind.benchmarks.EU':{...data['grind.benchmarks.EU'],amount:-50}}).skipped,['grind.benchmarks.EU'])
})
