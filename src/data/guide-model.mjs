import { z } from 'zod'
import wikiRows from './wiki.json' with { type: 'json' }

// Only known local covers, in-app tools and publisher wiki IDs are renderable.
// Both the Node API and the editor use the same schema.
export const covers = [
  'adventure',
  'academy',
  'dragon',
  'bosses',
  'grind',
  'horses',
  'crystals',
  'dungeon',
  'market',
  'fort',
  'meals',
  'season',
  'alchemy',
  'ships',
  'drakania',
  'treasure',
]
export const topics = [
  'Gear Upgrade',
  'Grinding',
  'Bosses',
  'Life Skills',
  'Getting Started',
  'Enhancing',
  'Quality of Life',
  'Market',
  'Node Wars',
  'PvP',
  'Journals',
]
export const relatedTools = [
  '/market',
  '/pearl-items',
  '/imperial-crates',
  '/market-alerts',
  '/exchanges',
  '/grind-tracker/user/summary',
  '/grind-tracker/league',
  '/grind-tracker/best-grind-spots',
  '/grind-tracker/combat-exp',
  '/grind-timer',
  '/character/default',
  '/artifacts/combat/lightstone/sets',
  '/consumable-planner/user',
  '/crystal-planner/user',
  '/skill-addon-planner/user',
  '/enhancing-simulator',
  '/enhancing-simulator/workshop',
  '/character/default/upgrade-path',
  '/enhancing-simulator/costs',
  '/enhancing-simulator/failstack-optimizer',
  '/enhancing-simulator/alchemy-stones',
  '/caphras-calculator',
  '/cron-stones-cost',
  '/brackets',
  '/mastery-brackets/gathering',
  '/boss-timer',
  '/greater-world-bosses',
  '/golden-pig-cave-tracker',
  '/server-buffs',
  '/checklist',
  '/tier-list',
  '/grind-tracker/tier-list',
  '/grind-tracker/class-popularity',
  '/patch-notes',
  '/beauty-album/most-popular',
  '/dressing-room',
  '/app',
  '/coupons',
  '/events',
  '/character/default/journals',
  '/character/default/treasures',
  '/character/default/gear-optimizer',
  '/grind-tracker/monster-ap-caps',
]
const wikiIds = new Set(wikiRows.map((row) => Number(row[1])))
const fields = {
  topic: z.enum(topics),
  art: z.enum(covers),
  tool: z.enum(['', ...relatedTools]),
  sources: z
    .array(z.int().refine((n) => wikiIds.has(n)))
    .max(5)
    .refine((a) => a.length === new Set(a).size),
}
const articleLength = (article) => article.sections.flat().join(' ').length <= 16000
export const guideDraft = z.strictObject({
  ...fields,
  title: z.string().max(95),
  summary: z.string().max(300),
  sections: z
    .array(z.tuple([z.string().max(100), z.string().max(4000)]))
    .min(1)
    .max(12),
})
export const savedGuideDraft = z.strictObject({ base: z.int().nonnegative(), data: guideDraft }).nullable()
export const playerGuide = z
  .strictObject({
    ...fields,
    title: z.string().trim().min(4, 'Write a title of at least four characters.').max(95),
    summary: z.string().trim().min(10, 'Summarize your guide in at least ten characters.').max(300),
    sections: z
      .array(
        z.tuple([
          z.string().trim().min(1, 'Add a heading to each section.').max(100),
          z.string().trim().min(10, 'Write at least ten characters in each section.').max(4000),
        ]),
      )
      .min(1)
      .max(12),
  })
  .refine(articleLength, 'Keep the combined sections under 16,000 characters.')

export function readingTime(sections) {
  return Math.max(1, Math.ceil(sections.flat().join(' ').trim().split(/\s+/).length / 180))
}
export const playerSlug = /^player-[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
