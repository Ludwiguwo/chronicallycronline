import type { Alerts } from './alarms'

export const voiceDefaults = { voice: '', speechRate: 1 }
export const minSpeechRate = 0.5
export const maxSpeechRate = 2

export function speechAvailable() {
  try {
    return (
      typeof window !== 'undefined' &&
      typeof window.SpeechSynthesisUtterance === 'function' &&
      typeof window.speechSynthesis?.getVoices === 'function' &&
      typeof window.speechSynthesis.speak === 'function'
    )
  } catch {
    return false
  }
}

// A voice URI is stable across a reordered OS list. Some engines supply no
// URI, so also support selecting one by language and installed name.
export const voiceId = (voice: SpeechSynthesisVoice) => voice.voiceURI || voice.lang + '/' + voice.name

export function localEnglishVoices(): SpeechSynthesisVoice[] {
  if (!speechAvailable()) return []
  try {
    const installed = new Map<string, SpeechSynthesisVoice>()
    for (const voice of window.speechSynthesis.getVoices()) {
      if (!voice.localService || !/^en(?:[-_]|$)/i.test(voice.lang)) continue
      const id = voiceId(voice)
      if (!id || id.length > 512 || installed.has(id)) continue
      installed.set(id, voice)
    }
    return [...installed.values()].sort(
      (a, b) =>
        Number(b.default) - Number(a.default) ||
        a.lang.localeCompare(b.lang, 'en') ||
        a.name.localeCompare(b.name, 'en'),
    )
  } catch {
    return []
  }
}

/** Queue local speech only. True means queued, not that the OS played it.
 * The caller owns event deduplication and any in-page or sound fallback. */
export function speakAlert(text: string, settings: Alerts): boolean {
  if (!settings.speech || !Number.isFinite(settings.volume) || settings.volume <= 0 || !text.trim()) return false
  const voices = localEnglishVoices()
  const voice = voices.find((item) => voiceId(item) === settings.voice) ?? voices[0]
  if (!voice) return false
  try {
    const utterance = new window.SpeechSynthesisUtterance(text.trim())
    utterance.lang = voice.lang
    utterance.voice = voice
    utterance.volume = Math.min(1, settings.volume / 100)
    utterance.rate = Number.isFinite(settings.speechRate)
      ? Math.min(maxSpeechRate, Math.max(minSpeechRate, settings.speechRate))
      : voiceDefaults.speechRate
    window.speechSynthesis.speak(utterance)
    return true
  } catch {
    // Voice engines and installed voices can disappear after enumeration.
    return false
  }
}
