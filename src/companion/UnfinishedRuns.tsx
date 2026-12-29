import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Archive, FolderClock, Pause, Play, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Modal } from '@/components/ui'
import { countdown, silver } from '@/lib/format'
import { moveSaved, readSaved, useSaved } from '@/lib/state'
import { activities, newSession, totals, type Activity, type Region } from '@/features/grind/session'
import { clockKey, emptyClock, readClock, resetClock, startClock, type GrindClock } from '@/features/grind/clock'
import { acknowledgePastAlarms, enableChime } from '@/features/grind/alarms'
import { draftKey } from './activities'
import { draftSchema, emptyDraft, sessionFor, type Draft } from './loot'
import { clearedDraft, hasProgress, sameRun, sameDraft } from './timed'
import { holdRun, openRun, pendingKey, pendingSchema, restoreReason, runLimit, type Unfinished } from './unfinished'

type Props = {
  region: Region
  mode: Activity
  clock: GrindClock
  draft: Draft
  record: Draft
  seconds: number
  net: number
  moved: () => void
}
const none: Unfinished[] = []
const format = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})
const elsewhere = 'This run changed in another tab. Close and reopen Unfinished runs.'
function Resume({ entry, clock, open }: { entry: Unfinished; clock: GrindClock; open: (start: boolean) => void }) {
  const [raw] = useSaved(draftKey(entry.region, entry.mode), emptyDraft)
  const blocked = restoreReason(clock, draftSchema.safeParse(raw).data)
  return (
    <div className="cr-resume">
      {blocked ? (
        <p className="cc-warning">{blocked}</p>
      ) : (
        <>
          <p className="cc-note">
            Restoring replaces the idle {activities[entry.mode].toLowerCase()} setup with this run’s character, goals
            and prices. Time spent away is excluded.
          </p>
          <div className="row">
            <Button size="sm" onClick={() => open(false)}>
              <Pause size={14} />
              {entry.timed ? 'Open paused' : 'Restore draft'}
            </Button>
            <Button size="sm" variant="primary" onClick={() => open(true)}>
              <Play size={14} />
              Resume timer
            </Button>
          </div>
        </>
      )}
    </div>
  )
}
function Summary({ row }: { row: Unfinished }) {
  const { draft, region, mode, date, elapsed } = row
  const net = useMemo(
    () => totals(sessionFor(newSession(region, mode, date), draft, Math.floor(elapsed / 1000))).net,
    [region, mode, date, draft, elapsed],
  )
  return (
    <div>
      <strong>{draft.spot || activities[mode]}</strong>
      <small>{[activities[mode], draft.character, format.format(date)].filter(Boolean).join(' · ')}</small>
      <small>
        {countdown(elapsed)} · {silver(net)} net silver
      </small>
    </div>
  )
}
export function UnfinishedRuns({ region, mode, clock, draft, record, seconds, net, moved }: Props) {
  const key = pendingKey(region)
  const [raw] = useSaved(key, none)
  const list = useMemo(() => pendingSchema(region).safeParse(raw).data, [raw, region])
  const [visible, show] = useState(false)
  const [query, replace] = useSearchParams()
  useEffect(() => {
    if (query.get('unfinished') !== '1') return
    show(true)
    const next = new URLSearchParams(query)
    next.delete('unfinished')
    replace(next, { replace: true })
  }, [query, replace])
  const [choice, choose] = useState<{ id: string; action: 'open' | 'discard' }>()
  const busyElsewhere = !!clock.context?.region && clock.context.region !== region
  const active = !busyElsewhere && !!(clock.context || clock.startedAt !== null || seconds || hasProgress(draft))
  const unchanged = () =>
    sameDraft(readSaved(key, none), raw) && sameRun(readClock(readSaved(clockKey, emptyClock)), clock)
  const close = () => {
    show(false)
    choose(undefined)
  }
  function hold() {
    if (!list || list.length >= runLimit || !active) return
    const current = draftKey(region, mode)
    if (!unchanged() || !sameDraft(record, readSaved(current, emptyDraft))) {
      toast.warning(elsewhere)
      return
    }
    const stored = holdRun(clock, region, mode, draft, Date.now())
    if (!stored) {
      toast.warning('Check your draft and keep the run under seven days.')
      return
    }
    const next = pendingSchema(region).safeParse([stored, ...list]).data
    if (!next) {
      toast.warning('The unfinished runs are too large. Restore or remove an older run.')
      return
    }
    if (
      !moveSaved([
        [key, next],
        [current, clearedDraft(draft)],
        [clockKey, resetClock(clock)],
      ])
    )
      return
    moved()
    toast.success('Run saved for later on PC ' + region)
  }
  function open(entry: Unfinished, start: boolean) {
    if (!list || !unchanged()) {
      toast.warning(elsewhere)
      return
    }
    const destination = draftKey(region, entry.mode)
    const result = openRun(entry, region, clock, draftSchema.safeParse(readSaved(destination, emptyDraft)).data)
    if (!result) {
      toast.warning('Save or clear your active run first.')
      return
    }
    let resumed = result.clock
    let restored = result.draft
    if (start) {
      const now = Date.now()
      resumed = startClock({ ...resumed, elapsed: entry.elapsed, runId: entry.id }, now, {
        mode: entry.mode,
        region,
        date: entry.date,
        spot: entry.draft.spot || undefined,
      })
      restored = { ...restored, seconds: 0, runId: resumed.runId }
    }
    if (
      !moveSaved([
        [destination, restored],
        [clockKey, resumed],
        ['companion.activity.' + region, entry.mode],
        [key, list.filter((r) => r.id !== entry.id)],
      ])
    )
      return
    if (resumed.context) acknowledgePastAlarms(resumed)
    if (start && resumed.sound) enableChime()
    moved()
    toast.success(start ? 'Timer resumed' : entry.timed ? 'Restored paused run' : 'Draft restored')
  }
  function discard(entry: Unfinished) {
    if (!list || !unchanged()) {
      toast.warning(elsewhere)
      return
    }
    if (moveSaved([[key, list.filter((r) => r.id !== entry.id)]])) choose(undefined)
  }
  return (
    <>
      <Button id="unfinished-runs" size="sm" variant="ghost" aria-label="Unfinished runs" onClick={() => show(true)}>
        <FolderClock size={15} />
        Unfinished{list?.length ? ' · ' + list.length : ''}
      </Button>
      {visible && (
        <Modal
          open
          onOpenChange={(v) => {
            if (!v) close()
          }}
          className="cr-unfinished"
          title="Unfinished runs"
          description={
            'PC ' +
            region +
            ' · Save up to ' +
            runLimit +
            ' runs for later. They stay out of journal totals and public reports.'
          }
        >
          {!list ? (
            <p role="alert" className="cc-warning">
              These drafts could not be read. Export your data in Settings before making changes.
            </p>
          ) : (
            <>
              {active && (
                <section className="cr-hold-run">
                  <div>
                    <strong>{draft.spot || activities[mode]}</strong>
                    <small>
                      Current run · {countdown(seconds * 1000)} · {silver(net)} net silver
                    </small>
                  </div>
                  <Button variant="primary" onClick={hold} disabled={list.length >= runLimit}>
                    <Archive size={16} />
                    Save for later
                  </Button>
                  <p className="cc-note">
                    {list.length >= runLimit
                      ? 'Remove an unfinished run to make room.'
                      : 'Stops this clock, capture and overlay. Keeps your loot, expenses, notes, goals and elapsed time.'}
                  </p>
                </section>
              )}
              {busyElsewhere && (
                <p className="cc-warning">Your active timer is on PC {clock.context?.region}. Finish that run first.</p>
              )}
              {!list.length ? (
                <p className="cc-note">
                  {active
                    ? 'No other unfinished runs.'
                    : 'When you have a draft or an active timer, open this panel to save it for later.'}
                </p>
              ) : (
                list.map((entry) => (
                  <section className="cr-held-run" key={entry.id}>
                    <Summary row={entry} />
                    <div className="row">
                      <Button size="sm" onClick={() => choose({ id: entry.id, action: 'open' })}>
                        Restore
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label={'Remove ' + (entry.draft.spot || activities[entry.mode])}
                        onClick={() => choose({ id: entry.id, action: 'discard' })}
                      >
                        <Trash2 size={15} />
                      </Button>
                    </div>
                    {choice?.id === entry.id &&
                      (choice.action === 'open' ? (
                        <Resume entry={entry} clock={clock} open={(start) => open(entry, start)} />
                      ) : (
                        <div className="cr-resume">
                          <p className="cc-warning">Permanently remove this unfinished run and its unsaved loot?</p>
                          <div className="row">
                            <Button size="sm" onClick={() => choose(undefined)}>
                              Cancel
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => discard(entry)}>
                              Remove run
                            </Button>
                          </div>
                        </div>
                      ))}
                  </section>
                ))
              )}
            </>
          )}
        </Modal>
      )}
    </>
  )
}
