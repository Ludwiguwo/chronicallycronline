import { useEffect, useState } from 'react'
import { useDndContext } from '@dnd-kit/core'
import { useSortable } from '@dnd-kit/sortable'

/** dnd-kit registers its keyboard listener in the next task to avoid treating
 * the pickup Space as a drop. Only signal pickup after that listener is
 * attached and the origin has been measured. Pointer drags are ready at once. */
export function useDragReady(isDragging: boolean) {
  const { activatorEvent, over } = useDndContext()
  const keyboard = isDragging && activatorEvent?.type === 'keydown' ? activatorEvent.timeStamp : null
  const [ready, setReady] = useState<number | null>(null)
  useEffect(() => {
    if (keyboard === null) return
    const timer = window.setTimeout(() => setReady(keyboard), 0)
    return () => window.clearTimeout(timer)
  }, [keyboard])
  return isDragging && (keyboard === null || (ready === keyboard && !!over))
}

export function usePlannerSortable(options: Parameters<typeof useSortable>[0]) {
  const sortable = useSortable(options)
  const moving = useDragReady(sortable.isDragging)
  return {
    ...sortable,
    isDragging: moving,
    attributes: {
      ...sortable.attributes,
      'data-dragging': sortable.isDragging || undefined,
      'aria-pressed': moving || undefined,
    },
  }
}
