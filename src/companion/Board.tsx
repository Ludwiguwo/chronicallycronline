import { useEffect, useRef, useState, type ReactNode, type CSSProperties, type RefObject } from 'react'
import { canvasSize, geometry, nearPanel, widgetNames, type OverlaySettings, type Widget } from './overlay'

export type RenderedWidgets = Record<Widget, ReactNode>
export function useWidth(ref: RefObject<HTMLDivElement | null>) {
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const resize = () => setWidth(el.clientWidth)
    const observer = new ResizeObserver(resize)
    observer.observe(el)
    resize()
    return () => observer.disconnect()
  }, [ref])
  return width
}
export function Board({
  options,
  content,
  items,
}: {
  options: OverlaySettings
  content: RenderedWidgets
  items: Widget[]
}) {
  const host = useRef<HTMLDivElement>(null)
  const width = useWidth(host)
  const scale = width / canvasSize.width
  const [mouse, move] = useState<{ x: number; y: number } | null>(null)
  const canFade = items.some((k) => geometry(options, k).fade)
  return (
    <div ref={host} className="cr-overlay-layout">
      {options.layout === 'board' && width >= 650 ? (
        <div className="cr-play-board">
          <div
            className="cr-panel-map"
            style={{ transform: 'scale(' + scale + ')' }}
            onPointerMove={
              canFade
                ? (e) => {
                    const bounds = e.currentTarget.getBoundingClientRect()
                    move({ x: (e.clientX - bounds.left) / scale, y: (e.clientY - bounds.top) / scale })
                  }
                : undefined
            }
            onPointerLeave={() => move(null)}
          >
            {items.map((key) => {
              const r = geometry(options, key)
              const faded = nearPanel(r, mouse, options.proximity)
              return (
                <section
                  key={key}
                  aria-label={widgetNames[key]}
                  className="cr-map-widget"
                  data-faded={faded}
                  data-pinned={r.pinned}
                  style={
                    {
                      left: r.x,
                      top: r.y,
                      width: r.width,
                      height: r.height,
                      borderRadius: options.radius,
                      '--gold': r.tint,
                    } as CSSProperties
                  }
                >
                  <h3>{widgetNames[key]}</h3>
                  <div className="cr-map-content">{content[key]}</div>
                </section>
              )
            })}
          </div>
        </div>
      ) : (
        items.map((item) => (
          <section
            key={item}
            aria-label={widgetNames[item]}
            style={{ '--gold': geometry(options, item).tint } as CSSProperties}
          >
            {content[item]}
          </section>
        ))
      )}
    </div>
  )
}
