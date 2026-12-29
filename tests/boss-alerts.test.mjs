import { test } from 'node:test'
import assert from 'node:assert/strict'
import 'tsx/esm'
import { createAlertGate } from '../src/features/boss/receipts.ts'
import { localEnglishVoices, voiceId } from '../src/features/boss/speech.ts'
const { readSettings, speakAlert, runAlertOnce } = await import('../src/features/boss/alarms.tsx')
const { settingsSchema } = await import('../src/features/boss/schemas.ts')

function environment(t, window, locks) {
  for (const [key, value] of [
    ['window', window],
    ['navigator', { locks }],
  ]) {
    const saved = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, value })
    t.after(() => {
      if (saved) Object.defineProperty(globalThis, key, saved)
      else delete globalThis[key]
    })
  }
}

const localUS = { voiceURI: 'us', name: 'Local US', lang: 'en-US', default: true, localService: true }
const localUK = { voiceURI: 'gb', name: 'Local UK', lang: 'en_GB', default: false, localService: true }
const remote = { ...localUS, localService: false, voiceURI: 'net' }
const french = { ...localUS, lang: 'fr', voiceURI: 'fr' }

function speechBrowser(t, voices) {
  const spoken = []
  const engine = { getVoices: () => voices, speak: (utterance) => spoken.push(utterance) }
  const browser = {
    speechSynthesis: engine,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text
      }
    },
    Notification: {
      requestPermission() {
        assert.fail('Speech must never request browser notifications')
      },
    },
  }
  environment(t, browser)
  return { spoken, engine, browser }
}

test('existing alarm backups load without speech preferences or opting users in', () => {
  const old = {
    on: true,
    selected: ['Garmoth'],
    leads: [3, 0],
    volume: 55,
    sound: true,
    speech: false,
    browser: true,
    greater: false,
    threshold: 1,
    buffs: ['moon'],
    cave: ['closed'],
  }
  const parsed = settingsSchema.parse(old)
  assert.deepEqual(parsed, { ...old, voice: '', speechRate: 1, fields: [] })
  assert.deepEqual(readSettings(old), parsed)
  assert.equal(settingsSchema.safeParse({ ...old, speechRate: 2.1 }).success, false)
  assert.equal(settingsSchema.safeParse({ ...old, voice: 'A'.repeat(513) }).success, false)
  assert.equal(readSettings({}).speech, false)
  assert.equal(typeof runAlertOnce, 'function')
})

test('speech only selects unique local English voices, honors speed and volume and falls back when a voice disappears', (t) => {
  const fallback = { ...localUK, voiceURI: '', lang: 'en', name: 'Other' }
  const { spoken, engine } = speechBrowser(t, [remote, localUK, french, localUS, localUK, fallback])
  const voices = localEnglishVoices()
  assert.equal(voices.length, 3)
  assert.equal(voices[0], localUS)
  assert.equal(voiceId(fallback), 'en/Other')
  const settings = readSettings({ speech: true, voice: 'gb', volume: 46, speechRate: 1.6 })
  assert.equal(settings.on, false)
  assert.equal(speakAlert('  A scheduled alert.  ', settings), true)
  assert.equal(spoken[0].text, 'A scheduled alert.')
  assert.equal(spoken[0].voice, localUK)
  assert.equal(spoken[0].lang, 'en_GB')
  assert.equal(spoken[0].rate, 1.6)
  assert.equal(spoken[0].volume, 0.46)
  engine.getVoices = () => [localUS, remote]
  assert.equal(speakAlert('Missing saved voice.', settings), true)
  assert.equal(spoken[1].voice, localUS)
  assert.equal(speakAlert('Remote requested.', { ...settings, voice: 'net' }), true)
  assert.equal(spoken[2].voice, localUS)
  engine.getVoices = () => [remote, french]
  assert.equal(speakAlert('No eligible voice.', settings), false)
  assert.equal(spoken.length, 3)
})

test('speech is silent on mute, missing support, empty text, missing consent, or an engine failure', (t) => {
  const settings = readSettings({ speech: true, volume: 20 })
  assert.equal(speakAlert('Test', settings), false)
  const { spoken, engine, browser } = speechBrowser(t, [localUS])
  assert.equal(speakAlert('Test', { ...settings, speech: false }), false)
  assert.equal(speakAlert('Test', { ...settings, volume: 0 }), false)
  assert.equal(speakAlert('  ', settings), false)
  engine.speak = () => {
    throw Error('blocked')
  }
  assert.equal(speakAlert('Test', settings), false)
  engine.getVoices = () => {
    throw Error('unavailable')
  }
  assert.equal(speakAlert('Test', settings), false)
  delete browser.SpeechSynthesisUtterance
  assert.equal(speakAlert('Test', settings), false)
  assert.deepEqual(spoken, [])
})

function storage() {
  const data = new Map()
  return { data, getItem: (id) => data.get(id) ?? null, setItem: (id, value) => data.set(id, value) }
}
function serializedLocks() {
  let queue = Promise.resolve()
  return {
    request(name, callback) {
      assert.equal(name, 'boss-alerts')
      const result = queue.then(callback)
      queue = result.catch(() => {})
      return result
    },
  }
}

test('tab-safe receipts serialize timer, speech and sound together and never retry a throwing delivery', async (t) => {
  const localStorage = storage()
  localStorage.setItem('boss:recent-alerts', 'malformed')
  environment(t, { localStorage }, serializedLocks())
  let now = Date.now()
  t.mock.method(Date, 'now', () => now)
  const first = createAlertGate(),
    second = createAlertGate()
  let calls = 0
  const play = () => {
    calls++
  }
  const claimed = await Promise.all([
    first.run('spawn', play),
    second.run('spawn', play),
    first.run('spawn', play),
    second.run('different-event', play),
  ])
  assert.equal(claimed.filter(Boolean).length, 2)
  assert.equal(calls, 2)
  assert.equal(await createAlertGate().run('spawn', play), false)
  now += 5 * 60_000
  assert.equal(await first.run('spawn', play), true)
  assert.equal(calls, 3)
  await assert.rejects(
    first.run('error', () => {
      calls++
      throw Error('failed')
    }),
    /failed/,
  )
  assert.equal(await second.run('error', play), false)
  assert.equal(calls, 4)
  for (let i = 0; i < 140; i++) await first.run('entry-' + i, play)
  assert.ok(Object.keys(JSON.parse(localStorage.getItem('boss:recent-alerts'))).length <= 128)
})

test('a same-origin channel elects one sound even without storage and Web Locks', async (t) => {
  const browser = {
    BroadcastChannel,
    get localStorage() {
      throw Error('storage blocked')
    },
  }
  environment(t, browser, {
    request() {
      throw Error('locks blocked')
    },
  })
  const tabs = [createAlertGate(), createAlertGate(), createAlertGate()]
  t.after(() => tabs.forEach((tab) => tab.close()))
  let calls = 0
  const play = () => {
    calls++
  }
  const votes = await Promise.all(tabs.map((tab) => tab.run('same-event', play)))
  assert.equal(votes.filter(Boolean).length, 1)
  assert.equal(calls, 1)
  const another = createAlertGate()
  t.after(() => another.close())
  assert.equal(await another.run('same-event', play), false)
  assert.equal(await another.run('new-event', play), true)
  assert.equal(calls, 2)
})

test('two tabs deliver a single bell, local utterance and silent desktop notification, with fallback between channels', async (t) => {
  const { testAlert } = await import('../src/features/boss/alarms.tsx')
  const speech = []
  const notes = []
  const frequencies = []
  let blocked = false
  class AudioContext {
    currentTime = 0
    state = 'running'
    createOscillator() {
      if (blocked) throw Error('Audio unavailable')
      return {
        frequency: { value: 0 },
        start() {
          frequencies.push(this.frequency.value)
        },
        stop() {},
        connect(node) {
          return node
        },
      }
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      }
    }
  }
  const desktop = class {
    static permission = 'granted'
    static requestPermission() {
      assert.fail('Delivery cannot prompt for permission')
    }
    constructor(title, options) {
      notes.push({ title, options })
    }
  }
  const browser = {
    localStorage: storage(),
    AudioContext,
    Notification: desktop,
    SpeechSynthesisUtterance: class {
      constructor(text) {
        this.text = text
      }
    },
    speechSynthesis: { getVoices: () => [localUS], speak: (value) => speech.push(value) },
    setTimeout() {},
  }
  environment(t, browser, serializedLocks())
  const settings = readSettings({ speech: true, sound: true, volume: 70, browser: true })
  const first = createAlertGate(),
    second = createAlertGate()
  const play = () => testAlert(settings)
  await Promise.all([first.run('test-alarm', play), second.run('test-alarm', play)])
  assert.deepEqual(frequencies, [880, 2114])
  assert.equal(speech.length, 1)
  assert.equal(notes.length, 1)
  assert.equal(notes[0].options.silent, true)
  blocked = true
  await first.run('blocked-bell', play)
  assert.equal(speech.length, 2)
  assert.equal(notes.length, 2)
  desktop.permission = 'denied'
  testAlert({ ...settings, volume: 0 })
  assert.equal(speech.length, 2)
  assert.equal(notes.length, 2)
})

test('old choices survive unavailable new voice and field options in synced data', () => {
  const saved = readSettings({
    on: true,
    selected: ['Kzarka'],
    speech: true,
    volume: 28,
    fields: ['Other'],
    voice: 'old',
    speechRate: 4,
  })
  assert.equal(saved.on, true)
  assert.deepEqual(saved.selected, ['Kzarka'])
  assert.equal(saved.speech, true)
  assert.equal(saved.volume, 28)
  assert.equal(saved.speechRate, 1)
  assert.deepEqual(saved.fields, [])
  assert.deepEqual(readSettings({ fields: ['Blue Whale', 'Blue Whale'] }).fields, ['Blue Whale'])
})
