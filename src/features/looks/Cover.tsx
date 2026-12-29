import { useEffect, useRef, useState } from 'react'
import { Box } from 'lucide-react'
import { cameraDefaults, geometryKey, type Look } from './lookModel'

// User-authored looks without photos get an accurate thumbnail. Only generate
// visible cards and reuse the image when the same design is seen again.
const cache = new Map<string, string>()
const pending = new Set<() => void>()
let rendering = false
function processNext() {
  if (!pending.size) {
    rendering = false
    return
  }
  rendering = true
  function next() {
    const job = pending.values().next().value
    if (job) {
      pending.delete(job)
      job()
    }
    processNext()
  }
  if ('requestIdleCallback' in window) window.requestIdleCallback(next, { timeout: 350 })
  else requestAnimationFrame(next)
}

export function Cover({ look }: { look: Look }) {
  const ref = useRef<HTMLSpanElement>(null)
  const key = geometryKey(look) + look.scene
  const [image, show] = useState<{ key: string; url: string }>()
  const url = cache.get(key) ?? (image?.key === key ? image.url : undefined)
  useEffect(() => {
    if (url || !ref.current) return
    let cancelled = false
    let job: (() => void) | undefined
    const render = async () => {
      try {
        const { still } = await import('./snapshot')
        if (cancelled) return
        job = () => {
          if (cancelled) return
          try {
            const url =
              cache.get(key) ??
              still(look, { ...cameraDefaults, view: 'Upper', angle: 20 }, 390, 468).toDataURL('image/webp', 0.86)
            if (cache.size >= 80) cache.delete(cache.keys().next().value!)
            cache.set(key, url)
            show({ key, url })
          } catch {
            /* Keep the 3D indicator when Canvas is unavailable. */
          }
        }
        pending.add(job)
        if (!rendering) processNext()
      } catch {
        /* Preview still available on the detail page. */
      }
    }
    const observer =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              if (!entries.some((entry) => entry.isIntersecting)) return
              observer?.disconnect()
              void render()
            },
            { rootMargin: '200px' },
          )
        : null
    if (observer) observer.observe(ref.current)
    else void render()
    return () => {
      cancelled = true
      observer?.disconnect()
      if (job) pending.delete(job)
    }
  }, [look, key, url])
  return url ? (
    <img src={url} alt="" />
  ) : (
    <span ref={ref} className="lk-cover-loading">
      <Box size={32} />
    </span>
  )
}
