import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import 'tsx/esm'

const styles = registerHooks({
  load(url, context, next) {
    return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, context)
  },
})
after(() => styles.deregister())
const { default: Feature } = await import('../src/features/boss/index.tsx')
const { BossFace, useClock } = await import('../src/features/boss/ui.tsx')
const { BossAlarms, useBossAlerts } = await import('../src/features/boss/alarms.tsx')
const { setSaved } = await import('../src/lib/state.ts')
const { standardTasks, recordProgress } = await import('../src/features/boss/checklist.ts')
const { resetWindow } = await import('../src/features/boss/schedule.ts')
const { BannerReader } = await import('../src/features/boss/BannerReader.tsx')
function render(url) {
  const html = renderToStaticMarkup(h(MemoryRouter, { initialEntries: [url] }, h(BossAlarms), h(Feature)))
  assert.equal((html.match(/<h1>/g) ?? []).length, 1)
  assert.doesNotMatch(html, /NaN|Invalid Date|\[object Object\]|undefined|Infinity/)
  return html
}

test('banner recognition starts closed and its local queue only offers review and dismissal', () => {
  const timer = render('/boss-timer#field-reports')
  const trigger = timer.match(/<button\b[^>]*>[\s\S]*?<\/button>/g).find((element) => element.includes('Banner reader'))
  assert.match(trigger, /aria-expanded="false"/)
  assert.doesNotMatch(timer, /Banner source|Notification banner reader|<video/)
  const at = Date.now()
  const pending = [{ target: 'Blue Whale', at, confidence: 92, source: 'window' }]
  const html = renderToStaticMarkup(
    h(BannerReader, {
      region: 'NA',
      now: at + 10_000,
      inbox: { pending, seen: {}, note: '' },
      dispatch: assert.fail,
      review: assert.fail,
      close: assert.fail,
    }),
  )
  assert.match(html, /PC NA/)
  assert.match(html, /Nothing posts automatically/)
  assert.match(html, /Paste text/)
  assert.match(html, /Screenshot/)
  assert.match(html, /Window/)
  assert.match(html, /Banner text/)
  assert.match(html, /1 pending/)
  assert.match(html, /OCR confidence 92% · 110s left/)
  assert.match(html, /aria-label="Review Blue Whale"/)
  assert.match(html, /aria-label="Dismiss Blue Whale"/)
  assert.doesNotMatch(html, /<video|Post sighting|Server channel|Nearby landmark|\/api\/board/)
})

test('every public boss page can render for a guest before network requests and browser permission checks', () => {
  for (const [url, title] of [
    ['/boss-timer', 'Boss Timer'],
    ['/greater-world-bosses', 'Greater World Bosses'],
    ['/golden-pig-cave-tracker', 'Golden Pig Cave Tracker'],
    ['/server-buffs', 'Server Buffs'],
    ['/checklist', 'Checklist'],
  ])
    assert.ok(render(url).includes('<h1>' + title + '</h1>'), url)
  assert.match(render('/boss-timer/?view=week'), /Weekly schedule/)
  assert.match(render('/golden-pig-cave-tracker'), /href="\/settings"/)
  assert.match(render('/checklist'), /Sunday weeklies/)
})

test('timer and home use the same alert selection and display clock', () => {
  let model
  function Home() {
    const clock = useClock()
    const alerts = useBossAlerts()
    model = { zone: clock.zone, alerts }
    return h(BossFace, { name: 'Kzarka', size: 42 })
  }
  setSaved('boss:clock', 'utc')
  setSaved('boss:alerts', {})
  const snapshot = () => renderToStaticMarkup(h(Home))
  assert.match(snapshot(), /data-boss="Kzarka"/)
  assert.equal(model.zone, 'UTC')
  assert.equal(model.alerts.enabled('Kzarka'), false)
  model.alerts.toggle('Kzarka')
  snapshot()
  assert.equal(model.alerts.enabled('Kzarka'), true)
  assert.equal(model.alerts.enabled('Garmoth'), false)
  assert.match(render('/boss-timer'), /aria-label="Kzarka alerts" aria-pressed="true"/)
  model.alerts.toggle('Kzarka')
  snapshot()
  assert.equal(model.alerts.enabled('Kzarka'), false)
  setSaved('boss:alerts', { on: true, selected: null, leads: 'bad' })
  assert.match(render('/boss-timer'), /Boss alerts/)
  setSaved('boss:alerts', {})
})

test('custom reminders and checklist state stay in their own region, hiding completed goals only for this period', () => {
  const now = Date.now()
  const { start } = resetWindow('EU', now, 'daily')
  const timer = {
    id: 'meeting',
    name: 'Guild meeting',
    zone: 'UTC',
    active: true,
    slots: [{ time: '20:15', days: [6] }],
  }
  const item = { ...standardTasks[0], name: 'My task' }
  const invalidTimer = { ...timer, id: 'bad', name: 'Invalid zone', zone: 'not-a-zone' }
  try {
    setSaved('region', 'EU')
    setSaved('boss:timers:EU', [timer, invalidTimer])
    setSaved('boss:checklist:EU', [recordProgress(item, start, 1)])
    const schedule = render('/boss-timer')
    assert.match(schedule, /Guild meeting/)
    assert.doesNotMatch(schedule, /Invalid zone/)
    assert.match(render('/checklist'), /My task/)
    setSaved('boss:hide-done', true)
    assert.doesNotMatch(render('/checklist'), /My task/)
    setSaved('boss:checklist:EU', [recordProgress(item, start - 86400000, 1)])
    assert.match(render('/checklist'), /My task/)
    setSaved('region', 'NA')
    assert.doesNotMatch(render('/checklist'), /My task/)
    assert.doesNotMatch(render('/boss-timer'), /Guild meeting/)
  } finally {
    setSaved('region', 'EU')
    setSaved('boss:hide-done', false)
    setSaved('boss:timers:EU', [])
    setSaved('boss:checklist:EU', standardTasks)
  }
})

test('invalid saved checklist entries do not hide valid rows or crash shared controls', () => {
  try {
    setSaved('boss:checklist:EU', [
      { ...standardTasks[0], name: 'Only once' },
      null,
      7,
      { ...standardTasks[1], reset: 'not-a-weekday' },
      { ...standardTasks[0], name: 'Duplicate' },
    ])
    const html = render('/checklist')
    assert.match(html, /Only once/)
    assert.doesNotMatch(html, /Duplicate|not-a-weekday/)
    setSaved('boss:checklist:EU', {})
    assert.match(render('/checklist'), /Collect login rewards/)
    setSaved('boss:checklist:EU', [])
    assert.match(render('/checklist'), /Your checklist is empty/)
  } finally {
    setSaved('boss:checklist:EU', standardTasks)
  }
})

test('guest timer and server buffs keep unreported activity unknown and expose history, sign-in and export', (t) => {
  const spawn = Date.parse('2026-12-28T21:15:00Z')
  let now = spawn - 1
  t.mock.method(Date, 'now', () => now)
  setSaved('region', 'EU')
  setSaved('boss:clock', 'utc')
  const before = render('/boss-timer')
  assert.match(before, /id="boss-health"/)
  assert.match(before, /Reports open at the next spawn/)
  assert.match(before, /Report history/)
  assert.match(before, /Export calendar/)
  now = spawn
  const timer = render('/boss-timer')
  assert.equal((timer.match(/Status unknown/g) ?? []).length, 2)
  assert.ok(timer.includes('21:15 – 21:45 UTC'))
  assert.match(timer, /Player reports expire after 90s/)
  assert.match(timer, /Sign in<\/a> to report HP/)
  assert.doesNotMatch(timer, /aria-label="[^"]+ reported HP"/)
  now += 30 * 60_000
  assert.doesNotMatch(render('/boss-timer'), /Status unknown/)
  const buffs = render('/server-buffs')
  assert.ok(buffs.includes('href="/server-buffs#edana-rulers"'))
  assert.match(buffs, /id="edana-rulers"/)
  assert.match(buffs, /Edana rulers/)
  assert.match(buffs, /Current ruler/)
  assert.match(buffs, /Previous ruler/)
  assert.match(buffs, /27 Dec 2026/)
  assert.match(buffs, /20 Dec 2026/)
  assert.equal((buffs.match(/ruler history"/g) ?? []).length, 10)
  assert.equal((buffs.match(/>Unknown</g) ?? []).length, 20)
})

test('only fresh numeric health readings show progress and the source remains escaped', async () => {
  const { HealthReading } = await import('../src/features/boss/BossHealth.tsx')
  const { healthBoard } = await import('../src/features/boss/observations.ts')
  const at = Date.parse('2026-12-28T21:15:00Z')
  const reading = {
    region: 'EU',
    createdAt: at,
    author: 'Family <A>',
    data: { boss: 'Kzarka', spawn: at, channel: 'Balenos-1', status: 'alive', hp: 38 },
  }
  function html(now, data = {}) {
    const report = { ...reading, data: { ...reading.data, ...data } }
    const slot = healthBoard('EU', now, [report]).current.find((slot) => slot.name === 'Kzarka')
    return renderToStaticMarkup(h(HealthReading, { slot, now, checked: true }))
  }
  const fresh = html(at + 16_000)
  assert.match(fresh, /aria-label="Kzarka reported HP"/)
  assert.match(fresh, /aria-valuenow="38"/)
  assert.match(fresh, /16s ago/)
  assert.match(fresh, /Balenos-1 · Reported by Family &lt;A&gt;/)
  const stale = html(at + 90_000)
  assert.match(stale, /Status unknown/)
  assert.match(stale, /Stale · 38% HP/)
  assert.doesNotMatch(stale, /progressbar/)
  assert.doesNotMatch(html(at, { hp: null }), /progressbar/)
  assert.match(html(at, { hp: 0, status: 'defeated' }), /aria-valuenow="0"/)
  assert.match(html(at, { hp: null, status: 'despawned' }), /Despawned/)
})

test('ruler results flag conflicts, blank results stay unknown, and only owners see delete', async () => {
  const { RulerName } = await import('../src/features/boss/EdanaRulers.tsx')
  const { ReportActions } = await import('../src/features/boss/ui.tsx')
  const now = Date.now()
  const result = (reign) => renderToStaticMarkup(h(RulerName, { reign: { latest: now, count: 1, ...reign }, now }))
  assert.match(result({ count: 0 }), /Unknown/)
  assert.match(result({ family: 'Family', count: 1 }), /Family/)
  const disputed = result({ disputed: true, count: 3 })
  assert.match(disputed, /Reports differ/)
  assert.match(disputed, /3 players/)
  const actions = (mine) =>
    renderToStaticMarkup(
      h(ReportActions, { row: { mine }, feed: { busy: false, signedIn: true }, allowConfirm: false }),
    )
  assert.equal(actions(false), '')
  assert.match(actions(true), /Remove your report/)
})

test('calendar download creates and cleans up one local ICS blob with the selected bosses and alarms', async () => {
  const { resolveObjectURL } = await import('node:buffer')
  const { downloadCalendar } = await import('../src/features/boss/CalendarExport.tsx')
  const previous = ['document', 'window'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  const calls = []
  let cleanup
  try {
    globalThis.document = {
      createElement(tag) {
        return {
          click() {
            calls.push({ tag, url: this.href, name: this.download })
          },
        }
      },
    }
    globalThis.window = {
      setTimeout(fn) {
        cleanup = fn
      },
    }
    const at = Date.parse('2026-12-28T22:15:00Z')
    assert.equal(downloadCalendar([], 'EU'), false)
    assert.equal(downloadCalendar([{ name: 'Garmoth', at }], 'EU', [5]), true)
    assert.equal(calls.length, 1)
    const [{ tag, url, name }] = calls
    assert.equal(tag, 'a')
    assert.equal(name, 'bdo-EU-20261228T221500Z.ics')
    const blob = resolveObjectURL(url)
    assert.equal(blob.type, 'text/calendar;charset=utf-8')
    const body = await blob.text()
    assert.ok(body.includes('DTSTART:20261228T221500Z\r\n'))
    assert.ok(body.includes('LOCATION:Garmoth’s Nest\r\n'))
    assert.ok(body.includes('TRIGGER:-PT5M\r\n'))
    cleanup()
    assert.equal(resolveObjectURL(url), undefined)
  } finally {
    for (const call of calls) URL.revokeObjectURL(call.url)
    for (const [key, descriptor] of previous) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  }
})

test('field and tax-ledger deep links open independent report sections with no fabricated sightings or payouts', (t) => {
  t.mock.method(Date, 'now', () => Date.parse('2026-12-28T21:16:00Z'))
  setSaved('region', 'EU')
  const timer = render('/boss-timer#field-reports')
  assert.match(timer, /id="field-reports"/)
  assert.ok(timer.includes('href="/boss-timer#field-reports"'))
  assert.match(timer, /Previous spawn/)
  assert.match(timer, /Report sighting/)
  assert.match(timer, /Checking sightings/)
  assert.doesNotMatch(timer, /class="bo-field-entry"/)
  const rulers = render('/server-buffs#edana-rulers')
  assert.ok(rulers.includes('href="/server-buffs#edana-ledger"'))
  assert.match(rulers, /Event Horizon/)
  assert.match(rulers, /DP \+1/)
  assert.match(rulers, /Bamboo Legion Lieutenant/)
  const ledger = render('/server-buffs#edana-ledger')
  assert.match(ledger, /id="edana-ledger"/)
  assert.match(ledger, /Report payout/)
  assert.match(ledger, /Estimate NA\/EU taxes/)
  assert.match(ledger, /750,000 per scroll/)
  assert.equal((ledger.match(/>Unknown</g) ?? []).length, 10)
  assert.equal((ledger.match(/payout history"/g) ?? []).length, 10)
  assert.doesNotMatch(ledger, /Current ruler/)
})

test('voice controls support missing APIs and locally installed voices without triggering permissions or speech on render', async () => {
  const { VoiceSettings } = await import('../src/features/boss/AlarmControls.tsx')
  const original = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const display = () => renderToStaticMarkup(h(VoiceSettings))
  const unsupported = display()
  assert.match(unsupported, /Speech is unavailable/)
  assert.match(unsupported, /disabled/)
  let prompts = 0
  let played = 0
  const getVoices = () => [{ voiceURI: 'test', localService: true, name: 'Voice', lang: 'en-US', default: true }]
  try {
    globalThis.window = {
      speechSynthesis: { getVoices, speak: () => played++ },
      SpeechSynthesisUtterance: class {},
      Notification: { requestPermission: () => prompts++ },
    }
    setSaved('boss:alerts', { speech: true, voice: 'test', speechRate: 1.6 })
    const enabled = display()
    assert.match(enabled, /English voice/)
    assert.match(enabled, /aria-label="Speech speed"/)
    assert.match(enabled, /1.6×/)
    assert.match(enabled, /Test voice/)
    assert.match(enabled, /Reset voice/)
    globalThis.window.speechSynthesis.getVoices = () => []
    assert.match(display(), /No local English voices found/)
    assert.equal(prompts, 0)
    assert.equal(played, 0)
  } finally {
    if (original) Object.defineProperty(globalThis, 'window', original)
    else delete globalThis.window
    setSaved('boss:alerts', {})
  }
})
