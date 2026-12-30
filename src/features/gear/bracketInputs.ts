import { z } from 'zod'
import { apBrackets, type Bracket } from '@/features/enhance/brackets'

export const bracketKey = 'gear.brackets.v1'
export const comparisonLimits = { AP: 500, DP: 999, DR: 700 }

// The planner's displayed thresholds extend to 499–500. Keep this
// presentation table separate from the published in-game bonuses.
export const displayedApBrackets: readonly Bracket[] = [
  ...apBrackets,
  ...Array.from({ length: 25 }, (_, i): Bracket => [451 + i * 2, 299 + i * 2]),
]

function pair(limit: number) {
  const stat = z.int().min(0).max(limit)
  return z.strictObject({ current: stat, goal: stat })
}

export const bracketInputsSchema = z.strictObject({
  AP: pair(comparisonLimits.AP),
  DP: pair(comparisonLimits.DP),
  DR: pair(comparisonLimits.DR),
})
export const bracketDefaults: z.infer<typeof bracketInputsSchema> = {
  AP: { current: 260, goal: 270 },
  DP: { current: 300, goal: 320 },
  DR: { current: 300, goal: 320 },
}

export function bracketInputs(saved: unknown) {
  const result = bracketInputsSchema.safeParse(saved)
  return result.success ? result.data : bracketDefaults
}
