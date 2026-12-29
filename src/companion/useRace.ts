import { useMemo } from 'react'
import { useProfile, useRegion, useSaved } from '@/lib/state'
import { rivalsKey, rivalsSchema, type Rival } from '@/features/grind/community'
import { useLeagueStanding } from '@/features/grind/state'
import { standingFor } from '@/features/grind/leagueModel'
import { chaseFor, rankBoard } from './chase'
import type { OverlaySettings } from './overlay'

const empty: Rival[] = []
export function useRace(active: boolean, options: OverlaySettings, now: number, net: number) {
  const { rankPeriod, chaseBoard } = options
  const profile = useProfile()
  const region = useRegion()
  const board = useLeagueStanding(active)
  const { entries, loading, error } = board
  const [raw] = useSaved(rivalsKey, empty)
  const rivals = useMemo(() => {
    if (chaseBoard === 'region') return
    const people = rivalsSchema.safeParse(raw).data ?? empty
    return new Set(people.filter((p) => p.region === region).map((p) => p.userId))
  }, [raw, region, chaseBoard])
  const scores = useMemo(() => (active ? rankBoard(entries, rankPeriod, now) : []), [entries, active, rankPeriod, now])
  const id = profile?.id
  const standing = useMemo(() => (id ? standingFor(scores, id) : null), [scores, id])
  const chase = useMemo(() => (id ? chaseFor(scores, id, net, rivals) : null), [scores, id, net, rivals])
  const message = !id
    ? 'Sign in to see your rank'
    : error
      ? 'League unavailable'
      : loading
        ? 'Checking league…'
        : !standing
          ? 'No report in this period'
          : rivals
            ? 'No ranked rivals in this period'
            : 'No other ranked players'
  return { standing, chase, message }
}
