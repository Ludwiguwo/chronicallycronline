import { z } from 'zod'
import type { Stats } from './stats'

// Keep the published full-series rewards of pre-page builds unchanged. These
// builds may already include health, accuracy etc. in manual adjustments.
export const journals: { key: string; name: string; stats: Stats; source: string }[] = [
  {
    key: 'bartali',
    name: 'Igor Bartali’s Adventures',
    stats: { sheet: 6, dp: 6 },
    source: 'Adventure Log Bookshelf · full series',
  },
  {
    key: 'main',
    name: 'Olvia Academy · A Gift for the Student',
    stats: { sheet: 2, dp: 2 },
    source: 'Combat course · replaces the regional quest rewards. Count this once per family.',
  },
  {
    key: 'kzarka',
    name: 'Barrier of Infestation',
    stats: { sheet: 1, dp: 1, hp: 40 },
    source: 'Elvia Kzarka · stages I–V',
  },
  {
    key: 'anniversary',
    name: '10th Anniversary Event Logs',
    stats: { sheet: 1, dp: 1, hp: 103 },
    source: 'Past event · check completion in your family logs',
  },
]

export type JournalReward = Stats & { inventory?: number }
export type JournalPage = { key: string; series: string; reward: JournalReward }
export type JournalRow = { name: string; pages: JournalPage[] }

const rewardLabels: Partial<Record<keyof JournalReward, string>> = {
  hp: 'Health Points',
  stamina: 'Stamina',
  sheet: 'AP',
  accuracy: 'All Accuracy',
  inventory: 'Inventory Slots',
  dp: 'DP',
  dr: 'Damage Reduction',
  eva: 'Evasion',
  weight: 'Weight Limit',
}

export function journalRewardRows(stats: JournalReward) {
  return (Object.keys(stats) as (keyof JournalReward)[]).flatMap((key) => {
    const label = rewardLabels[key]
    const value = stats[key]
    return label && value ? [{ label, value }] : []
  })
}

const hp = (hp: number): JournalReward => ({ hp })
const stamina = (stamina: number): JournalReward => ({ stamina })
const ap = (sheet = 1): JournalReward => ({ sheet })
const dp = (dp = 1): JournalReward => ({ dp, dr: dp })
const accuracy = (accuracy: number): JournalReward => ({ accuracy })
const evasion = (eva: number): JournalReward => ({ eva })
const weight = (weight: number): JournalReward => ({ weight })
const slot = { inventory: 1 }

// In-game reward facts checked against the public Character Info page tips.
// Inventory has no combat stat. It is included only in the journal summary.
const chapters: JournalReward[][] = [
  [hp(30), stamina(30), hp(30)],
  [ap(), hp(30), accuracy(4), slot, dp(), hp(30), stamina(30)],
  [hp(30), stamina(30), dp(2), hp(30), dp()],
  [hp(30), stamina(30), hp(30), evasion(2)],
  [hp(30), ap(), stamina(30), accuracy(5)],
  [slot, ap(), stamina(35), hp(30), accuracy(4), hp(30)],
  [hp(30), stamina(40), hp(30), dp()],
  [hp(30), weight(4), hp(30), evasion(1), accuracy(5), hp(30)],
  [stamina(35), hp(35), accuracy(6), weight(6)],
  [hp(36), evasion(2), slot, stamina(35), hp(36)],
  [weight(5), hp(35), stamina(35), hp(36), hp(35)],
  [ap(), stamina(35), dp(), evasion(1)],
  [hp(38), evasion(1), accuracy(5), hp(38), slot, weight(7)],
  [stamina(35), ap(2), stamina(38), hp(35)],
  [evasion(1), weight(6), hp(38), hp(35)],
]

function row(series: string, prefix: string, name: string, rewards: JournalReward[]): JournalRow {
  return { name, pages: rewards.map((reward, i) => ({ series, key: prefix + '.' + (i + 1), reward })) }
}

export const bartaliChapters = chapters.map((pages, i) => row('bartali', 'b' + (i + 1), 'Chapter ' + (i + 1), pages))
export const questRows = [
  row('kzarka', 'k', 'Barrier of Infestation (Quest)', [dp(), hp(20), ap()]),
  row('main', 'papu', 'A Gift for Papu', [dp()]),
  row('main', 'mother', 'Mother’s Warning', [ap()]),
  row('main', 'taebaek', '[LoML] Ruler of Taebaek', [ap()]),
  row('main', 'dokkebi', '[LoML] Dokkebi’s Gift', [{ dr: 1, dp: 1 }]),
  row('anniversary', 'ann', '10th Anniversary', [hp(103), ap(), dp()]),
]
export const bartaliPages = bartaliChapters.flatMap((c) => c.pages)
export const questPages = questRows.flatMap((c) => c.pages)
export const journalPages = [...bartaliPages, ...questPages]
const pageIndex = new Map(journalPages.map((p) => [p.key, p]))
const seriesKeys = new Set(journals.map((j) => j.key))

export const journalSchema = z
  .array(z.string().refine((key) => seriesKeys.has(key) || pageIndex.has(key)))
  .max(journalPages.length)
  .refine((keys) => {
    const active = new Set(keys)
    if (active.size !== keys.length) return false
    // A series and a page in that same series cannot both award stats.
    return keys.every((key) => {
      const page = pageIndex.get(key)
      return !page || !active.has(page.series)
    })
  })

export function activeJournalPages(keys: string[]) {
  const active = new Set(keys)
  return new Set(journalPages.filter((p) => active.has(p.key) || active.has(p.series)).map((p) => p.key))
}

/** Convert just the series a user edits. Keep the others exactly as saved. */
export function selectJournalPages(keys: string[], pages: JournalPage[], checked: boolean) {
  const series = new Set(pages.map((page) => page.series))
  const active = new Set(keys)
  for (const key of series) {
    if (active.delete(key)) for (const page of journalPages) if (page.series === key) active.add(page.key)
  }
  for (const page of pages) {
    if (checked) active.add(page.key)
    else active.delete(page.key)
  }
  return [...active]
}

export function journalTotals(keys: string[]): JournalReward {
  if (!keys.length) return {}
  const active = new Set(keys)
  const total: JournalReward = {}
  function collect(reward: JournalReward) {
    for (const key of Object.keys(reward) as (keyof JournalReward)[]) {
      total[key] = (total[key] ?? 0) + (reward[key] ?? 0)
    }
  }
  // Show each reward at its first selected page in chapter order, regardless
  // of the order in which the user chose those pages.
  for (const series of journals) if (active.has(series.key)) collect(series.stats)
  for (const page of journalPages) if (active.has(page.key) && !active.has(page.series)) collect(page.reward)
  return total
}

export function journalBonuses(keys: string[]): Stats {
  const total = journalTotals(keys)
  delete total.inventory
  return total
}
