import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { toast } from 'sonner'
import { classNames } from '@/lib/classes'
import { moveSaved, readSaved, useProfile, useRegion, useSaved } from '@/lib/state'
import { useBoardData } from './boards'
import { seasonStanding } from './leagueModel'
import { customSpotsKey, customSpotsSchema, type CustomSpot } from './community'
import { planJournal, readBoard, sessionSchema, toReport, type Activity, type Region, type Session } from './session'
import type { Sample } from './insights'
import type { LifePreset } from './dropModel'

const slots: Session[] = []
const lists: string[] = []

/** Split long histories across account records. Check every changed record before committing a batch. */
export function useLedger() {
  const [a] = useSaved('grind.sessions.1', slots)
  const [b] = useSaved('grind.sessions.2', slots)
  const [c] = useSaved('grind.sessions.3', slots)
  const [d] = useSaved('grind.sessions.4', slots)
  const [favorites, setFavorites] = useSaved('grind.favorites', lists)
  const [boardVersion, setBoardVersion] = useState(0)
  const region = useRegion()
  const { sessions, corrupt } = useMemo(() => {
    const raw = [a, b, c, d].flat()
    const sessions: Session[] = []
    const seen = new Set<string>()
    for (const entry of raw) {
      const checked = sessionSchema.safeParse(entry)
      if (!checked.success || seen.has(checked.data.id)) continue
      seen.add(checked.data.id)
      sessions.push(checked.data)
    }
    return { sessions: sessions.sort((x, y) => y.date - x.date), corrupt: raw.length !== sessions.length }
  }, [a, b, c, d])
  const regional = useMemo(() => sessions.filter((s) => s.region === region), [sessions, region])
  const personal: Sample[] = useMemo(() => regional.map((s) => ({ ...toReport(s), at: s.date })), [regional])
  const save = (incoming: Session[], remove?: string | readonly string[], related: [string, unknown][] = []) => {
    if (corrupt) {
      toast.error('Some records could not be read. Back up your data in Settings before changing this journal.')
      return false
    }
    const parts = [a, b, c, d]
    const changes: [string, unknown][] = []
    const result = planJournal(parts, incoming, remove)
    if (!result.ok) {
      toast.error(result.error)
      return false
    }
    const next = result.parts
    for (const [index, bucket] of next.entries()) {
      const key = 'grind.sessions.' + (index + 1)
      if (readSaved(key, slots) !== parts[index]) {
        toast.warning('Your journal changed. Review the latest entries before saving.')
        return false
      }
      if (parts[index].length !== bucket.length || bucket.some((s, j) => parts[index][j] !== s))
        changes.push([key, bucket])
    }
    return moveSaved([...changes, ...related], 'Unable to save the journal.')
  }
  const toggleFavorite = (name: string) =>
    setFavorites((current) => (current.includes(name) ? current.filter((v) => v !== name) : [...current, name]))
  return {
    sessions,
    regional,
    region,
    personal,
    save,
    corrupt,
    favorites,
    toggleFavorite,
    boardVersion,
    refreshBoard: () => {
      setBoardVersion((v) => v + 1)
      window.dispatchEvent(new Event('grind-league-update'))
    },
  }
}
export type EditorRequest = {
  trackerSpot?: string
  season?: boolean
  fromCompanion?: Session
  reviewCurrent?: () => boolean
  relatedChanges?: () => [string, unknown][]
  lifePreset?: LifePreset
  session?: Session
  duplicate?: boolean
  mode?: Activity
  spot?: string
  seconds?: number
  date?: number
  onSaved?: (session: Session) => void
}
type ToolState = ReturnType<typeof useLedger> & {
  edit: (options?: EditorRequest) => void
  publish: (session: Session) => void
  remove: (session: Session) => void
}
export const GrindContext = createContext<ToolState | null>(null)
export function useGrind() {
  const state = useContext(GrindContext)
  if (!state) throw Error('GrindContext is missing')
  return state
}

export type DataSource = 'personal' | 'league'
const parseReports = (data: unknown, region: Region) => readBoard(data, region, classNames)
export function useBoard(enabled: boolean, userId?: string, keepWhileRefreshing = false, includeUnranked = false) {
  const region = useRegion()
  const version = useContext(GrindContext)?.boardVersion
  const suffix = (userId ? '&userId=' + encodeURIComponent(userId) : '') + (includeUnranked ? '' : '&ranked=1')
  const result = useBoardData(
    enabled,
    '/api/board/grind?region=' + region + '&limit=500' + suffix,
    parseReports,
    version,
    keepWhileRefreshing,
  )
  const entries = useMemo(() => {
    const rows = result.data?.entries ?? []
    return rows.filter((row) => (!userId || row.userId === userId) && (includeUnranked || !row.data.unranked))
  }, [result.data, userId, includeUnranked])
  const samples = useMemo(
    () => entries.filter((e) => !e.data.unranked).map((e) => ({ ...e.data, at: e.createdAt })),
    [entries],
  )
  return {
    entries,
    omitted: result.data?.omitted ?? 0,
    error: result.error,
    loading: result.loading,
    refresh: result.refresh,
    samples,
  }
}

/** The companion can subscribe without rendering a journal or passing account data. */
export function useLeagueStanding(enabled = true) {
  const profile = useProfile()
  const active = enabled && !!profile
  const { entries, loading, error, refresh } = useBoard(active, undefined, true)
  const standing = useMemo(
    () => (profile && active ? seasonStanding(entries, profile.id) : null),
    [entries, profile, active],
  )
  useEffect(() => {
    if (!active) return
    const visible = () => {
      if (!document.hidden) refresh()
    }
    const id = window.setInterval(visible, 120_000)
    window.addEventListener('grind-league-update', refresh)
    document.addEventListener('visibilitychange', visible)
    return () => {
      window.clearInterval(id)
      window.removeEventListener('grind-league-update', refresh)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [active, refresh])
  return { standing, entries, loading, error, refresh }
}

const noSpots: CustomSpot[] = []
export function useCustomSpots() {
  const region = useRegion()
  const [saved, setSaved] = useSaved(customSpotsKey, noSpots)
  const checked = useMemo(() => customSpotsSchema.safeParse(saved), [saved])
  const all = checked.data ?? noSpots
  const spots = useMemo(() => all.filter((row) => row.region === region), [all, region])
  return { all, spots, corrupt: !checked.success, setSaved }
}
export function useSamples(initial: DataSource = 'personal') {
  const { personal } = useGrind()
  const [dataSource, setDataSource] = useState<DataSource>(initial)
  const board = useBoard(dataSource === 'league')
  const samples = dataSource === 'personal' ? personal : board.samples
  return { dataSource, setDataSource, board, samples }
}
