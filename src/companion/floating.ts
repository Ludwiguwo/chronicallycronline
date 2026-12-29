import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

type PipWindow = Window & {
  documentPictureInPicture?: { requestWindow: (options: { width: number; height: number }) => Promise<Window> }
}
type FloatingOptions = {
  title: string
  noun: string
  bodyClass: string
  onLost?: () => void
}

// A popup has no Vite document and no React root. Render into it with a portal,
// using copies of the local CSS rules that already loaded in the owner tab.
function initialize(target: Window, options: FloatingOptions) {
  target.document.title = 'ChronicallyCronline · ' + options.title
  target.document.documentElement.lang = 'en'
  target.document.body.className = options.bodyClass
  for (const sheet of document.styleSheets) {
    if (sheet.disabled) continue
    try {
      const style = target.document.createElement('style')
      style.textContent = Array.from(sheet.cssRules, (r) => r.cssText).join('\n')
      if (sheet.media.mediaText) style.media = sheet.media.mediaText
      target.document.head.appendChild(style)
    } catch {
      if (sheet.href && new URL(sheet.href).origin === location.origin) {
        const link = target.document.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        target.document.head.appendChild(link)
      }
    }
  }
}

export function useFloatingWindow(options: FloatingOptions) {
  const [target, setTarget] = useState<Window | null>(null)
  const [opening, setOpening] = useState(false)
  const controller = useRef<Window | null>(null)
  const generation = useRef(0)
  const alive = useRef(true)
  const [pinFailed, setPinFailed] = useState(false)
  const onLost = useRef(options.onLost)
  onLost.current = options.onLost
  const pip = pinFailed ? undefined : (window as PipWindow).documentPictureInPicture
  const close = useCallback(() => {
    generation.current++
    const previous = controller.current
    controller.current = null
    if (alive.current) {
      setTarget(null)
      setOpening(false)
    }
    previous?.close()
  }, [])
  useEffect(() => {
    alive.current = true
    window.addEventListener('pagehide', close)
    return () => {
      alive.current = false
      window.removeEventListener('pagehide', close)
      close()
    }
  }, [close])
  async function open(width: number, height: number) {
    if (controller.current && !controller.current.closed) {
      controller.current.focus()
      return true
    }
    const version = ++generation.current
    setOpening(true)
    try {
      const next = pip
        ? await pip.requestWindow({ width, height })
        : window.open(
            'about:blank',
            '_blank',
            'popup,width=' + width + ',height=' + height + ',resizable=yes,scrollbars=yes',
          )
      if (!next) {
        toast.info('Allow pop-ups to open the ' + options.noun + '.')
        return false
      }
      if (!alive.current || version !== generation.current) {
        next.close()
        return false
      }
      controller.current = next
      initialize(next, options)
      next.addEventListener(
        'pagehide',
        () => {
          if (controller.current === next) {
            controller.current = null
            if (alive.current) {
              setTarget(null)
              onLost.current?.()
            }
          }
        },
        { once: true },
      )
      setTarget(next)
      return true
    } catch {
      if (!alive.current || version !== generation.current) return false
      close()
      if (pip) {
        setPinFailed(true)
        toast.info('Pinning is unavailable here. Choose Open ' + options.noun + ' to use a floating window.')
      } else toast.error('Couldn’t open the ' + options.noun + '. Check your pop-up settings.')
      return false
    } finally {
      if (alive.current && version === generation.current) setOpening(false)
    }
  }
  return { target, opening, open, close, pip: !!pip }
}
