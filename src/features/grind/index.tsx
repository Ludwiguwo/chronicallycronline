import { lazy, Suspense, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { Tooltip } from 'radix-ui'
import { Button, Modal } from '@/components/ui'
import { useProfile, useRegion } from '@/lib/state'
import { GrindContext, useLedger, type EditorRequest } from './state'
import { activeActivity, type Session } from './session'
import { archivePath, archivedModes, isArchivedTool } from '@/data/tools'
import { Archive } from 'lucide-react'
import { dateLabel } from './common'
import { getPage } from './Nav'
import Journal from './Journal'
import InsightsPage from './InsightsPage'
import CustomPrices from './CustomPrices'
import SpotBrowser from './SpotBrowser'
import CombatExp from './CombatExp'
import Discover from './Discover'
import League from './League'
import { PublishReport } from './LeagueShare'
import ClassesPage from './Classes'
import TimerPage from './TimerPage'
import './grind.css'
import { TrackerNavigation, useLibrary } from './tracker/Navigation'
import { bySpotId, runMode } from './tracker/locations'
import Summary from './tracker/Summary'
import './tracker/tracker.css'
import './tracker/navigation.css'
import './tracker/summary.css'
import './tracker/entry.css'

import Experience from './tracker/Experience'
import BestSpots from './tracker/BestSpots'
import GrindLeague from './tracker/GrindLeague'
import GrindTiers from './tracker/GrindTiers'
import ClassPopularity from './tracker/ClassPopularity'
import MonsterCaps from './tracker/MonsterCaps'
import SpotPage from './tracker/SpotPage'
import Prices from './tracker/Prices'
import ClassicSummary from './tracker/ClassicSummary'
const JournalEditor = lazy(() => import('./Editor'))
const CustomSpots = lazy(() => import('./tracker/CustomSpots'))
const SessionEditor = lazy(() => import('./tracker/SessionEditor'))

// Saved links to the original journal can carry filters or an unfinished
// import. Only route to the new summary when it can honor the entire query.
const journalKeys = [
  'view',
  'new',
  'mode',
  'period',
  'class',
  'character',
  'spot',
  'after',
  'before',
  'skill',
  'scroll',
  'agris',
  'q',
  'order',
  'netMin',
  'netMax',
  'minutesMin',
  'minutesMax',
  'quantityMin',
  'quantityMax',
  'loot',
  'channel',
  'hourlyMin',
  'hourlyMax',
  'trashMin',
  'trashMax',
]
function trackerPage(pathname: string, params: URLSearchParams, page: ReturnType<typeof getPage>, customLife: boolean) {
  const has = (keys: string[]) => keys.some((key) => params.has(key))
  const summary = /^\/grind-tracker(?:\/user(?:\/(?:life|scrolls|dungeon|bosses))?\/summary)?\/?$/
  if (customLife || (summary.test(pathname) && !has(journalKeys))) return <Summary mode={runMode(pathname)} />
  if (
    /^\/grind-tracker\/user(?:\/(?:life|scrolls|dungeon|bosses))?\/summary\/old(?:\/(?:class|overtime))?\/?$/.test(
      pathname,
    )
  )
    return <ClassicSummary mode={runMode(pathname)} />
  const spot = pathname.match(/^\/grind-tracker\/user\/spot\/([\w-]+)\/?$/)?.[1]
  if (spot) return <SpotPage id={spot} />
  const publicId = pathname.match(/^\/grind-tracker\/leaderboard\/player\/([\w-]{1,80})\/?$/)?.[1]
  if (publicId) return <GrindLeague publicId={publicId} />
  if (page === 'exp' && params.get('view') !== 'planner') return <Experience />
  if (params.has('view')) return null
  if (page === 'prices' && !has(['drop', 'item'])) return <Prices />
  if (page === 'classes') return <ClassPopularity />
  if (/^\/grind-tracker\/(?:league(?:\/season)?|leaderboard)\/?$/.test(pathname) && !params.has('player'))
    return <GrindLeague />
  const selection = pathname.match(/^\/grind-tracker\/tier-list(?:\/([\w-]+))?\/?$/)
  if (selection && !params.has('spot')) return <GrindTiers slug={selection[1]} />
  if (!has(['spot', 'q', 'type', 'treasure'])) {
    if (/^\/grind-tracker\/monster-ap-caps\/?$/.test(pathname)) return <MonsterCaps />
    if (/^\/grind-tracker\/best-grind-spots(?:\/(?:item\/)?\d+)?\/?$/.test(pathname)) return <BestSpots />
  }
  return null
}

function journalPage(page: ReturnType<typeof getPage>) {
  switch (page) {
    case 'timer':
      return <TimerPage />
    case 'insights':
      return <InsightsPage />
    case 'prices':
      return <CustomPrices />
    case 'spots':
      return <SpotBrowser />
    case 'discover':
      return <Discover />
    case 'exp':
      return <CombatExp />
    case 'league':
      return <League />
    case 'classes':
    case 'tiers':
      return <ClassesPage key={page} tier={page === 'tiers'} />
    default:
      return <Journal sessionsPage={page === 'sessions'} />
  }
}

function Tool() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const ledger = useLedger()
  const custom = useLibrary()
  const [editor, edit] = useState<EditorRequest>()
  const target = editor?.trackerSpot
    ? (bySpotId.get(editor.trackerSpot) ?? custom.find((s) => s.id === editor.trackerSpot))
    : undefined
  const [sharing, publish] = useState<Session>()
  const [deleting, remove] = useState<Session>()
  const customLife = /^\/grind-tracker\/user\/life\/(?:create|discover|mine)\/?$/.test(pathname)
  const page = getPage(pathname)
  const archived =
    isArchivedTool(pathname) ||
    !activeActivity(runMode(pathname, custom)) ||
    archivedModes.some((m) => m === params.get('mode')) ||
    /^\/grind-tracker\/(?:league|leaderboard)\//.test(pathname)
  const tracker = trackerPage(pathname, params, page, customLife)
  function confirmDelete() {
    if (!deleting || !ledger.save([], deleting.id)) return
    remove(undefined)
    toast.success('Session deleted.')
  }
  return (
    <GrindContext.Provider value={{ ...ledger, edit: (request = {}) => edit(request), publish, remove }}>
      <div className="gr-tool">
        {archived && (
          <Button asChild variant="ghost" size="sm">
            <Link to={archivePath}>
              <Archive size={14} />
              Archived tools
            </Link>
          </Button>
        )}
        {tracker ? (
          <Tooltip.Provider skipDelayDuration={100}>
            <div className="gt-skin gt-scroll">{tracker}</div>
          </Tooltip.Provider>
        ) : (
          journalPage(page)
        )}
      </div>
      {customLife && (
        <Suspense
          fallback={
            <div className="gt-skin gt-overlay" role="status">
              Loading spots…
            </div>
          }
        >
          <Tooltip.Provider>
            <CustomSpots />
          </Tooltip.Provider>
        </Suspense>
      )}
      {editor && (
        <Suspense
          fallback={
            <div className="gt-skin gt-overlay" role="status">
              Loading session…
            </div>
          }
        >
          {target ? (
            <SessionEditor spot={target} request={editor} close={() => edit(undefined)} />
          ) : (
            <JournalEditor request={editor} close={() => edit(undefined)} />
          )}
        </Suspense>
      )}
      {sharing && <PublishReport session={sharing} close={() => publish(undefined)} />}
      <Modal
        open={!!deleting}
        onOpenChange={(state) => !state && remove(undefined)}
        title="Delete this session?"
        description={
          deleting
            ? deleting.spot +
              ' · ' +
              dateLabel(deleting.date, true) +
              '. This permanently removes the private session. Shared league reports stay public until withdrawn.'
            : undefined
        }
      >
        <div className="row">
          <Button onClick={() => remove(undefined)}>Cancel</Button>
          <Button variant="danger" onClick={confirmDelete}>
            Delete session
          </Button>
        </div>
      </Modal>
    </GrindContext.Provider>
  )
}

export default function Grind() {
  const profile = useProfile()
  const region = useRegion()
  const location = useLocation()
  return (
    <TrackerNavigation key={(profile?.id ?? 'guest') + '-' + region}>
      <Tool key={location.pathname} />
    </TrackerNavigation>
  )
}
