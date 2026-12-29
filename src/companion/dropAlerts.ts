import { useEffect, useMemo, useRef } from 'react'
import { toast } from 'sonner'
import { useProfile, useSaved } from '@/lib/state'
import { playSound, unlockSound } from '@/lib/soundLibrary'
import { silver } from '@/lib/format'
import { cueFor, dropSoundSchema, quietDrops, soundKey, type DropOptions } from './dropRules'
import type { MatchedLine } from './loot'

export function useDropConfig() {
  const [raw, save] = useSaved<DropOptions>(soundKey, quietDrops)
  const settings = useMemo(() => dropSoundSchema.safeParse(raw).data ?? quietDrops, [raw])
  return { settings, save }
}
export function dropSound(owner: string, sound: string, volume: number) {
  void playSound(owner, sound, volume)
    .then((note) => {
      if (note) toast.info(note, { id: 'cc-missing-sound' })
    })
    .catch(() => toast.warning('Open Drop sounds and preview an alert to allow audio.', { id: 'cc-audio-permission' }))
}
export function useDropAlerts() {
  const { settings } = useDropConfig()
  const owner = useProfile()?.id ?? 'guest'
  const latest = useRef({ settings, owner })
  latest.current = { settings, owner }
  useEffect(() => {
    if (!settings.enabled || !settings.volume) return
    const unlock = () => unlockSound()
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [settings.enabled, settings.volume])
  // Invoked at the point of addition, never by a rerender or a remote save.
  return (lines: MatchedLine[], live = false) => {
    const { settings, owner } = latest.current
    if (live && !settings.live) return false
    const hit = cueFor(
      settings,
      lines.filter((row) => row.known).map((row) => row.value),
    )
    if (!hit) return false
    const { item, rule } = hit
    toast(live ? 'Loot detected · review pending' : 'Loot added', {
      description: silver(item.quantity) + ' × ' + item.item,
      id: 'cc-drop-alert',
      duration: 5500,
    })
    dropSound(owner, rule.sound, settings.volume)
    return true
  }
}
