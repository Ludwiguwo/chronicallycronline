import { useEffect, useRef, useState } from 'react'
import type { PercentCrop } from 'react-image-crop'
import { toast } from 'sonner'
import { useProfile } from '@/lib/state'
import type { CaptureSource } from './CaptureSource'
import { sample, sampler } from './signals'
import { dropSound, useDropConfig } from './dropAlerts'
import { FlashDetector, FlashCues, flashHeight, flashWidth } from './flash'

export function useRareFlash(capture: CaptureSource, watching: boolean, custom: PercentCrop | null) {
  const { stream, video, area } = capture
  const region = custom ?? area
  const {
    settings: { enabled, live, flash, volume },
  } = useDropConfig()
  const owner = useProfile()?.id ?? 'guest'
  const on = !!(enabled && live && flash.enabled && volume && stream)
  const [cues] = useState(() => new FlashCues())
  const beforeRead = useRef(() => {})
  useEffect(() => {
    cues.reset()
    if (!on || !watching || !stream) return
    const el = video.current,
      track = stream.getVideoTracks()[0]
    if (!el || !track) return
    const detector = new FlashDetector()
    const width = el.videoWidth,
      height = el.videoHeight
    let ctx: CanvasRenderingContext2D | undefined
    let last = -1,
      failed = false
    const scan = () => {
      if (failed) return
      if (
        !track.enabled ||
        track.muted ||
        track.readyState !== 'live' ||
        el.paused ||
        el.readyState < 2 ||
        el.srcObject !== stream ||
        el.videoWidth !== width ||
        el.videoHeight !== height
      ) {
        detector.reset()
        return
      }
      if (el.currentTime === last) return
      last = el.currentTime
      try {
        ctx ??= sampler(flashWidth, flashHeight)
        const now = performance.now()
        if (!detector.observe(sample(el, region, ctx), now)) return
        cues.heard(now)
        toast('Possible rare drop', {
          id: 'cc-drop-alert',
          description: 'Gold highlight detected. Check the item log.',
        })
        dropSound(owner, flash.sound, volume)
      } catch {
        failed = true
        toast.warning('Rare flash paused. Check the crop and restart Watch log.')
      }
    }
    scan()
    beforeRead.current = scan
    const interval = window.setInterval(scan, 150)
    return () => {
      beforeRead.current = () => {}
      window.clearInterval(interval)
      cues.reset()
    }
  }, [on, watching, stream, video, region, owner, flash.sound, volume, cues])
  return { on, cues, beforeRead }
}
