import { useSaved } from '@/lib/state'
import type { Gear, Step } from './gear'

// Missing Cron counts come from a player's tooltip. Keep them separate from
// the published profiles and from the simulator's temporary rule experiments.
export function useTooltipCrons() {
  const [values, save] = useSaved<Record<string, number>>('enhance.tooltipCrons', {})
  function get(piece: Gear, step: Step) {
    if (!step.manualCron) return step.cron
    const count = values[piece.id + ':' + step.target]
    return Number.isInteger(count) && count > 0 && count <= 99_999 ? count : 0
  }
  function set(piece: Gear, step: Step, count: number) {
    if (!step.manualCron) return
    const id = piece.id + ':' + step.target
    save((previous) => {
      const next = { ...previous }
      if (count === 0) delete next[id]
      else next[id] = count
      return next
    })
  }
  return { get, set }
}
