import { useMemo } from 'react'
import { useSaved } from '@/lib/state'
import {
  dropPriceKey,
  dropPricesSchema,
  lifePresetsKey,
  lifePresetsSchema,
  priceTools,
  type LifePreset,
  type PriceRule,
} from './dropModel'
import type { Region } from './session'

const noRules: PriceRule[] = []
const noPresets: LifePreset[] = []

/** Lightweight, network-free lookup for the journal, Companion and OCR review.
 * Only call apply on a newly added line or in an explicitly requested refresh. */
export function useDropPrices(region: Region) {
  const [stored, setStored] = useSaved(dropPriceKey(region), noRules)
  const parsed = useMemo(() => dropPricesSchema.safeParse(stored), [stored])
  const rules = parsed.data ?? noRules
  const tools = useMemo(() => priceTools(rules, region), [rules, region])
  return { ...tools, rules, corrupt: !parsed.success, setStored }
}

export function useLifePresets(region: Region) {
  const [stored, setStored] = useSaved(lifePresetsKey, noPresets)
  const parsed = useMemo(() => lifePresetsSchema.safeParse(stored), [stored])
  const all = parsed.data ?? noPresets
  const presets = useMemo(() => all.filter((p) => p.region === region), [all, region])
  return { all, presets, corrupt: !parsed.success, setStored }
}
