import { useEffect, useRef, useState } from 'react'

export function useEditHistory<T>(initial: T, commit?: (next: T) => boolean) {
  const [present, set] = useState(initial)
  const past = useRef<T[]>([])
  const future = useRef<T[]>([])
  const last = useRef({ group: '', time: 0 })
  function edit(next: T, group = '') {
    if (next === present || commit?.(next) === false) return
    const time = Date.now()
    if (!group || group !== last.current.group || time - last.current.time > 800) {
      past.current = [...past.current.slice(-49), present]
    }
    last.current = { group, time }
    future.current = []
    set(next)
  }
  function travel(from: T[], to: T[]) {
    const next = from.at(-1)
    if (!next || commit?.(next) === false) return
    to.push(present)
    from.pop()
    last.current = { group: '', time: 0 }
    set(next)
  }
  const undo = () => travel(past.current, future.current)
  const redo = () => travel(future.current, past.current)
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        !(e.ctrlKey || e.metaKey) ||
        e.altKey ||
        document.querySelector('[role="dialog"], [role="listbox"]')
      )
        return
      if (e.target instanceof HTMLElement && e.target.closest('input,textarea,[contenteditable=true]')) return
      const key = e.key.toLowerCase()
      if (key !== 'z' && key !== 'y') return
      e.preventDefault()
      if (key === 'y' || e.shiftKey) redo()
      else undo()
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  })
  return { present, edit, undo, redo, canUndo: !!past.current.length, canRedo: !!future.current.length }
}
