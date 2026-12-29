import { combatStats, type Combat } from './combat'

export type Reading = { level?: number; progress: number }
export const maxLiveChange = 5
export const minLiveConfidence = 70
const round = (n: number) => Math.round(n * 1e4) / 1e4

// Accept only a level and an unambiguous single percentage. A crop that also
// includes a loot bonus, health bar or another level needs a manual correction.
export function parseExpReading(input: string): Reading | null {
  if (!input || input.length > 160) return null
  const text = input.normalize('NFKC').replace(/\s+/g, ' ').trim()
  const match =
    /^(?:(?:lv\.?|level)\s*:?\s*(\d{1,2})\s*)?(?:combat\s*)?(?:exp\.?\s*:?\s*)?[\[(]?\s*(\d{1,3}(?:[.,]\d{1,4})?)\s*%\s*[\])]?$/.exec(
      text.toLowerCase(),
    ) ?? /^(\d{1,2})\s+[\[(]?\s*(\d{1,3}(?:[.,]\d{1,4})?)\s*%\s*[\])]?$/.exec(text)
  if (!match) return null
  const level = match[1] ? Number(match[1]) : undefined
  const progress = Number(match[2].replace(',', '.'))
  if ((level !== undefined && (level < 1 || level > 75)) || progress > 100) return null
  return level === undefined ? { progress } : { level, progress }
}

export type UpdateKind = 'start' | 'current' | 'skip'
export type ReadResult = { ok: true; value: Combat } | { ok: false; error: string }
export function applyReading(combat: Combat, reading: Reading, kind: UpdateKind, confidence?: number): ReadResult {
  const { progress, level = combat.level } = reading
  if (
    !Number.isFinite(progress) ||
    progress < 0 ||
    progress > 100 ||
    !Number.isInteger(level) ||
    level < 1 ||
    level > 75
  )
    return { ok: false, error: 'Check the level and EXP percentage.' }
  if (confidence !== undefined && (!Number.isFinite(confidence) || confidence < minLiveConfidence))
    return { ok: false, error: 'The reader is unsure of this value. Check the text before applying it.' }
  if (kind === 'start') {
    const { excluded: _, ...rest } = combat
    return { ok: true, value: { ...rest, level, start: round(progress), exp: 0 } }
  }
  if (level !== combat.level)
    return { ok: false, error: 'Level changed. Finish the previous level before recording a new one.' }
  if (level === 75) return { ok: false, error: 'Level 75 is the current cap.' }
  const delta = round(progress - combatStats(combat, 0).current)
  if (delta < 0) return { ok: false, error: 'Progress went backwards. Check the crop, level and starting EXP.' }
  if (confidence !== undefined && delta > maxLiveChange)
    return { ok: false, error: 'The EXP bar moved more than five points. Check the value before applying it.' }
  if (delta === 0) return { ok: true, value: combat }
  if (kind === 'skip') return { ok: true, value: { ...combat, excluded: round((combat.excluded ?? 0) + delta) } }
  return { ok: true, value: { ...combat, exp: round(combat.exp + delta) } }
}
