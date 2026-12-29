import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Modal } from '@/components/ui'
import { useProfile, useRegion } from '@/lib/state'
import { GrindContext, useLedger, type EditorRequest } from './state'
import type { Session } from './session'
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
import Editor from './Editor'
import TimerPage from './TimerPage'
import './grind.css'

function Tool() {
  const { pathname } = useLocation()
  const ledger = useLedger()
  const [editor, edit] = useState<EditorRequest>()
  const [sharing, publish] = useState<Session>()
  const [deleting, remove] = useState<Session>()
  const page = getPage(pathname)
  function confirmDelete() {
    if (!deleting || !ledger.save([], deleting.id)) return
    remove(undefined)
    toast.success('Session deleted.')
  }
  return (
    <GrindContext.Provider value={{ ...ledger, edit: (request = {}) => edit(request), publish, remove }}>
      <div className="gr-tool">
        {page === 'timer' ? (
          <TimerPage />
        ) : page === 'insights' ? (
          <InsightsPage />
        ) : page === 'prices' ? (
          <CustomPrices />
        ) : page === 'spots' ? (
          <SpotBrowser />
        ) : page === 'discover' ? (
          <Discover />
        ) : page === 'exp' ? (
          <CombatExp />
        ) : page === 'league' ? (
          <League />
        ) : page === 'classes' || page === 'tiers' ? (
          <ClassesPage key={page} tier={page === 'tiers'} />
        ) : (
          <Journal sessionsPage={page === 'sessions'} />
        )}
      </div>
      {editor && <Editor request={editor} close={() => edit(undefined)} />}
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
  return <Tool key={(profile?.id ?? 'guest') + '-' + region + '-' + location.pathname} />
}
