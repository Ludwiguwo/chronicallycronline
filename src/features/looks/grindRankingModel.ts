import { classStats, type Sample, type TierMetric } from '@/features/grind/insights'
import { blankList, rankingZone, roster, withCategory, type TierList } from './tierModel'

const metricLabels: Record<TierMetric, string> = {
  hourly: 'Silver per hour',
  median: 'Median silver per hour',
  trashHourly: 'Trash per hour',
}
type Groups = ReturnType<typeof classStats>

// This is the only projection from measured groups to an editable list. Build
// every field from known tier slots and constants, never by spreading a sample.
export function projectGroups(
  groups: Groups,
  mode: TierList['mode'],
  metric: TierMetric,
  ambiguous = new Set<string>(),
) {
  const list = blankList(mode, 'PvE')
  list.title = 'Grinding · ' + metricLabels[metric]
  const available = new Set(roster(list))
  let count = 0,
    omitted = 0
  for (const group of [...groups].sort((a, b) => b[metric] - a[metric])) {
    if (!group.tier) continue
    const row = list.rows.find((r) => r.label === group.tier)
    // An untagged class cannot be attributed to either specialization.
    if (!row || ambiguous.has(group.label) || !available.delete(group.label)) {
      omitted++
      continue
    }
    row.slots.push(group.label)
    count++
  }
  return { list, count, omitted }
}

export function prepareGrindReview(
  samples: Sample[],
  bySpec: boolean,
  metric: TierMetric,
  minHours: number,
  spot: string,
) {
  const pve = samples.filter((sample) => sample.mode === 'pve' && (!spot || sample.spot === spot))
  const classes = projectGroups(classStats(pve, false, metric, minHours), 'classes', metric)
  // An imported journal can put a full card label in the class field without
  // specifying a style. Skip this entire ambiguous group, including any genuine
  // runs with the same label, without changing the displayed grade thresholds.
  const ambiguous = new Set(pve.filter((s) => !s.spec && s.className.includes(' · ')).map((s) => s.className))
  const specs = bySpec ? projectGroups(classStats(pve, true, metric, minHours), 'specs', metric, ambiguous) : undefined
  return {
    classes,
    specs,
    metricLabel: metricLabels[metric],
    initial: specs && specs.count >= 2 ? ('specs' as const) : ('classes' as const),
    spot: rankingZone(spot),
  }
}

export type GrindReview = ReturnType<typeof prepareGrindReview>

export function reviewedDraft(
  review: GrindReview,
  mode: TierList['mode'],
  title: string,
  includeZone: boolean,
): TierList | null {
  const selected = review[mode]
  if (!selected || selected.count < 2 || !title.trim() || title.length > 100) return null
  return withCategory({ ...selected.list, title: title.trim() }, 'PvE', includeZone ? review.spot : '')
}
