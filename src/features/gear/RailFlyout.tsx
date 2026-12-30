import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react'
import { Popover, Tooltip } from 'radix-ui'
import { useSingleColumn } from './plannerViewport'

// A short breakdown can cover the grade or equipment being edited. Only a
// list that actually overflows needs mouse interaction for scrolling.
function observeOverflow(element: HTMLDivElement | null) {
  if (!element) return
  const refresh = () => element.toggleAttribute('data-scrollable', element.scrollHeight > element.clientHeight)
  const observer = new ResizeObserver(refresh)
  observer.observe(element)
  refresh()
  return () => observer.disconnect()
}

export type RailPosition = { side: 'top' | 'bottom'; alignOffset: number; sideOffset: number }
export default function RailFlyout({
  children,
  quote = false,
  position,
}: {
  children: ReactNode
  quote?: boolean
  position?: RailPosition
}) {
  return (
    <Tooltip.Portal>
      <Tooltip.Content
        ref={observeOverflow}
        side={position?.side ?? 'left'}
        sideOffset={position?.sideOffset ?? 8}
        align={position ? 'end' : 'center'}
        alignOffset={position?.alignOffset}
        collisionPadding={10}
        className={quote ? 'gear-rail-flyout gear-rail-quote' : 'gear-rail-flyout gear-rail-breakdown'}
      >
        {children}
      </Tooltip.Content>
    </Tooltip.Portal>
  )
}

// Pointer previews leave the gear controls underneath usable. A tap, click
// or Enter pins the same breakdown so it can also be read and scrolled.
export function SilverDetails({
  label,
  trigger,
  children,
}: {
  label: string
  trigger: ReactElement
  children: ReactNode
}) {
  const [pinned, setPinned] = useState(false)
  const [preview, setPreview] = useState(false)
  const compact = useSingleColumn()
  const anchor = useRef<HTMLButtonElement>(null)
  // Resizing can move the trigger offscreen and back under the mouse.
  // Close the old preview before the rail scrolls to the new position.
  // Otherwise the old hover grace area can swallow the next pointer entry.
  useEffect(() => {
    if (!preview || pinned) return
    const resize = () => {
      if (!anchor.current?.matches(':hover, :focus-visible')) setPreview(false)
    }
    window.addEventListener('resize', resize)
    return () => window.removeEventListener('resize', resize)
  }, [preview, pinned])
  return (
    <Popover.Root open={pinned} onOpenChange={setPinned}>
      <Tooltip.Root open={preview && !pinned} onOpenChange={setPreview}>
        <Tooltip.Trigger asChild>
          <Popover.Trigger ref={anchor} asChild>
            {trigger}
          </Popover.Trigger>
        </Tooltip.Trigger>
        <RailFlyout quote>{children}</RailFlyout>
      </Tooltip.Root>
      <Popover.Portal>
        <Popover.Content
          aria-label={label}
          side={compact ? 'top' : 'left'}
          sideOffset={8}
          collisionPadding={12}
          className="gear-rail-flyout gear-rail-quote gear-rail-pinned"
        >
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  )
}
