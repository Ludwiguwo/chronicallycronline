import { createStore, get, update, del, type UseStore } from 'idb-keyval'

// Files stay in this browser profile. Account records only contain opaque
// reference IDs, so a different device can use the built-in fallback sound.
export type Clip = { id: string; title: string; duration: number; data: Blob }
export type ClipInfo = Omit<Clip, 'data'>
export const clipLimit = 12
let library: UseStore | undefined
function localLibrary() {
  return (library ??= createStore('cronline-alerts', 'library'))
}
export async function clips(owner: string): Promise<ClipInfo[]> {
  const saved = await get<Clip[]>(owner, localLibrary())
  return (saved ?? []).map(({ id, title, duration }) => ({ id, title, duration }))
}
export function clearLibrary(owner: string) {
  return del(owner, localLibrary())
}
export async function removeClip(owner: string, id: string) {
  await update<Clip[]>(owner, (all = []) => all.filter((c) => c.id !== id), localLibrary())
  stopSound(owner)
}
let audio: AudioContext | undefined
let playing: { owner: string; node: AudioScheduledSourceNode } | undefined
let generation = 0
export function unlockSound() {
  try {
    if (typeof AudioContext === 'undefined') return
    if (!audio || audio.state === 'closed') audio = new AudioContext()
    if (audio.state === 'suspended') void audio.resume().catch(() => {})
    return audio
  } catch {
    return
  }
}
export function stopSound(owner?: string) {
  if (owner && playing && owner !== playing.owner) return
  generation++
  if (playing)
    try {
      playing.node.stop()
    } catch {
      /* Already ended. */
    }
  playing = undefined
}
export async function addClip(owner: string, file: File) {
  if (!/\.(mp3|wav|ogg)$/i.test(file.name) || !file.size || file.size > 2 * 1024 * 1024)
    throw new Error('Choose an MP3, WAV or OGG file up to 2 MB.')
  const context = unlockSound()
  if (!context) throw new Error('Audio playback is unavailable here.')
  const decoded = await context.decodeAudioData(await file.arrayBuffer()).catch(() => null)
  if (!decoded || !Number.isFinite(decoded.duration) || decoded.duration <= 0)
    throw new Error('This browser could not read the sound.')
  if (decoded.duration > 15) throw new Error('Choose an alert sound of 15 seconds or less.')
  const clip = {
    id: 'clip-' + crypto.randomUUID(),
    title:
      file.name
        .replace(/\.[^.]+$/, '')
        .slice(0, 55)
        .trim() || 'Alert',
    duration: decoded.duration,
    data: file.slice(),
  }
  const db = localLibrary()
  let full = false
  await update<Clip[]>(
    owner,
    (all = []) => {
      full = all.length >= clipLimit
      return full ? all : [...all, clip]
    },
    db,
  )
  if (full) throw new Error('Remove a sound before adding another.')
  return clip.id
}

const presets: Record<string, [OscillatorType, number, number, number]> = {
  coin: ['sine', 2350, 1770, 0.31],
  gong: ['sine', 370, 325, 0.95],
  spark: ['triangle', 720, 1850, 0.22],
  signal: ['sine', 890, 890, 0.45],
}
/** A single short chime or user-selected clip. Drop cues never queue up. */
export async function playSound(owner: string, key: string, volume: number) {
  stopSound()
  const ticket = generation
  const context = unlockSound()
  if (!context) throw new Error('This browser does not support sound.')
  if (!volume) return
  const playingNow = () => context.state === 'running'
  if (!playingNow()) {
    await Promise.race([context.resume(), new Promise((resolve) => setTimeout(resolve, 300))])
    if (!playingNow()) throw new Error('Click Preview in Drop sounds to allow audio.')
  }
  let clip: AudioBuffer | undefined
  if (key.startsWith('clip-')) {
    try {
      const entry = (await get<Clip[]>(owner, localLibrary()))?.find((c) => c.id === key)
      if (entry) clip = await context.decodeAudioData(await entry.data.arrayBuffer())
    } catch {
      /* Unavailable on this device. Use the built-in coin. */
    }
  }
  if (ticket !== generation) return
  const gain = context.createGain()
  gain.connect(context.destination)
  const level = Math.min(1, Math.max(0, volume / 100))
  const t = context.currentTime
  const node = clip ? context.createBufferSource() : context.createOscillator()
  playing = { node, owner }
  node.onended = () => {
    if (playing?.node === node) playing = undefined
    node.disconnect()
    gain.disconnect()
  }
  if ('buffer' in node && clip) {
    node.buffer = clip
    gain.gain.value = level
    node.connect(gain)
    node.start()
    return
  }
  if ('frequency' in node) {
    const [type, start, end, duration] = presets[key] ?? presets.coin
    node.type = type
    node.frequency.setValueAtTime(start, t)
    node.frequency.exponentialRampToValueAtTime(end, t + duration * 0.24)
    gain.gain.setValueAtTime(0, t)
    gain.gain.linearRampToValueAtTime(0.26 * level, t + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    node.connect(gain)
    node.start()
    node.stop(t + duration + 0.01)
  }
  return key.startsWith('clip-') ? 'Clip unavailable on this device. Using Coin.' : undefined
}
