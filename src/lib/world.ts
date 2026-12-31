import { z } from 'zod'
import { useSaved } from './state'

export const worldOptions = [
  ['time', 'Day and night'],
  ['boss', 'World bosses'],
  ['edana', 'Edana’s Blessing'],
  ['cave', 'Golden Pig Cave'],
  ['timer', 'Grind timer'],
] as const
export const worldSchema = z.object({
  time: z.boolean(),
  boss: z.boolean(),
  edana: z.boolean(),
  cave: z.boolean(),
  timer: z.boolean(),
})
const defaults = { time: true, boss: true, edana: false, cave: false, timer: false }
export function useWorldSettings() {
  const [raw, save] = useSaved('header.widgets', defaults)
  const parsed = worldSchema.safeParse(raw)
  return [parsed.success ? parsed.data : defaults, save] as const
}
