import { z } from 'zod'
import { activities, skills, type Activity, type Region } from '../features/grind/session'

export const activitySchema = z.enum(['pve', 'life', 'scrolls', 'dungeon', 'bosses'])
export const activityOptions = Object.entries(activities).map(([value, label]) => ({ value, label }))
export const activityPlaces: Record<Activity, string> = {
  pve: 'Grind spot',
  life: 'Route or activity',
  scrolls: 'Summon scroll',
  dungeon: 'Dungeon',
  bosses: 'Boss',
}
export const activityArt: Record<Activity, string> = {
  pve: 'grind',
  life: 'meals',
  scrolls: 'scroll',
  dungeon: 'dungeon',
  bosses: 'dragon',
}
// Retain the original grinding key so existing player drafts need no migration.
export function draftKey(region: Region, mode: Activity) {
  return 'companion.draft.' + region + (mode === 'pve' ? '' : '.' + mode)
}
export const lifeSchema = z.object({
  skill: z.enum(skills),
  mastery: z.int().min(0).max(9999),
  energy: z.int().min(0).max(100000),
  agris: z.int().min(0).max(10000000),
  dropRate: z.number().min(0).max(10000),
})
export type Life = z.infer<typeof lifeSchema>
export const emptyLife: Life = { skill: 'Gathering', mastery: 0, energy: 0, agris: 0, dropRate: 0 }
export function keepLife(life?: Life): Life | undefined {
  return life ? { ...emptyLife, skill: life.skill, mastery: life.mastery } : undefined
}
