import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  AlarmClock,
  ArrowUpRight,
  BookOpen,
  ChevronDown,
  Coins,
  Maximize2,
  Monitor,
  Pause,
  PictureInPicture2,
  Play,
  RotateCcw,
  Save,
  Settings2,
  Swords,
  Timer,
  Trash2,
} from 'lucide-react'
import { Collapsible, Progress } from 'radix-ui'
import { toast } from 'sonner'
import clsx from 'clsx'
import { Button, Check as Checkbox, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { classNames } from '@/lib/classes'
import { useDropPrices } from '@/features/grind/dropPrices'
import { useLedger } from '@/features/grind/state'
import { enableChime } from '@/features/grind/alarms'
import {
  clockKey,
  emptyClock,
  elapsedMs,
  pauseClock,
  readClock,
  reminderStatus,
  resetClock,
  startClock,
  type GrindClock,
} from '@/features/grind/clock'
import {
  newSession,
  payoutPercent,
  sessionSchema,
  totals,
  activities,
  type Activity,
  type Session,
} from '@/features/grind/session'
import { useCustomSpots } from '@/features/grind/state'
import {
  activitySchema,
  activityPlaces,
  activityArt,
  activityOptions,
  draftKey,
  emptyLife,
} from '@/companion/activities'
import { LifeDetails } from '@/companion/LifeDetails'
import { UnfinishedRuns } from '@/companion/UnfinishedRuns'
import { useCompanionZones } from '@/companion/zones'
import { nextBosses } from '@/features/boss/schedule'
import { BossFace, useClock } from '@/features/boss/ui'
import { DesktopSetup } from '@/components/DesktopSetup'
import { ScreenAwake } from '@/components/Display'
import { RegionMenu } from '@/components/RegionMenu'
import { countdown, silver } from '@/lib/format'
import { moveSaved, readSaved, useProfile, useRegion, useSaved } from '@/lib/state'
import { useNow } from '@/lib/time'
import { art } from '@/lib/feeds'
import { draftSchema, emptyDraft, sessionFor, type Draft } from '@/companion/loot'
import { supplyCost } from '@/companion/supplies'
import { clearedDraft, detachedDraft, hasProgress, sameRun, sameDraft } from '@/companion/timed'
import { StreamControls } from '@/companion/Stream'
import { WindowMirror } from '@/companion/WindowMirror'
import { CombatDetails } from '@/companion/CombatDetails'
import { Goals } from '@/companion/Goals'
import { goalProgress } from '@/companion/goals'
import { observations, type Observation } from '@/companion/uptime'
import { SessionAlerts } from '@/companion/SessionAlerts'
import { Overlay } from '@/companion/Overlay'
import { LootPanel } from '@/companion/LootPanel'
import { ZonePicker } from '@/companion/Picker'
import '@/styles/companion.css'

type Patch = (changes: Partial<Draft>) => void
type Prompt = 'reset' | 'clear' | 'save' | 'spot'
const choices = [{ value: '', label: 'No class selected' }, ...classNames.map((value) => ({ value, label: value }))]
const clip = (text: string, max = 1e14) => Math.min(max, Math.max(0, Math.floor(Number(text) || 0)))
function ProgressLine({ value, total, label }: { value: number; total: number; label: string }) {
  const ratio = Math.max(0, Math.min(1, value / Math.max(1, total)))
  return (
    <Progress.Root className="cr-progress" value={ratio * 100} aria-label={label}>
      <Progress.Indicator style={{ transform: 'translateX(' + (ratio - 1) * 100 + '%)' }} />
    </Progress.Root>
  )
}
function BossAndBuffs({ clock, now }: { clock: GrindClock; now: number }) {
  const region = useRegion()
  const zone = useClock()
  const minute = Math.floor(now / 60000)
  const bosses = useMemo(() => nextBosses(region, minute * 60000, 3), [region, minute])
  const reminders = clock.reminders.filter((r) => r.enabled)
  const due = reminders
    .map((r) => ({ name: r.name, id: r.id, ...reminderStatus(r, elapsedMs(clock, now)) }))
    .sort((a, b) => a.remain - b.remain)
  return (
    <section className="panel cr-buffs">
      <header className="cr-block-head">
        <h2>Next spawn</h2>
        <Link to="/boss-timer" className="cc-more-link">
          Boss timer
          <ArrowUpRight size={14} />
        </Link>
      </header>
      {bosses
        .filter((b) => b.at === bosses[0].at)
        .map((b) => (
          <div key={b.name} className="cr-boss">
            <BossFace name={b.name} size={38} />
            <span>
              <strong>{b.name}</strong>
              <small>{zone.when(b.at, now)}</small>
            </span>
            <b>{countdown(b.at - now)}</b>
          </div>
        ))}
      <Link to="/grind-timer" className="cr-reminders">
        <AlarmClock size={17} />
        {!due.length ? 'Set consumable reminders' : due.length + ' active reminders'}
        <ArrowUpRight size={14} />
      </Link>
      {due.slice(0, 6).map((r) => (
        <div className="cr-reminder" key={r.id}>
          <span>{r.name}</span>
          <b>{r.done ? 'Due' : countdown(r.remain, false)}</b>
        </div>
      ))}
    </section>
  )
}
function SessionDetails({ draft, patch }: { draft: Draft; patch: Patch }) {
  return (
    <section className="panel cr-details">
      <Collapsible.Root>
        <Collapsible.Trigger className="cr-collapsible">
          <Settings2 size={17} />
          Character, costs & tax
          <ChevronDown size={16} />
        </Collapsible.Trigger>
        <Collapsible.Content className="cr-more">
          <div className="cr-grid-inputs">
            <Input
              label="Character"
              maxLength={40}
              value={draft.character}
              placeholder="Optional"
              onChange={(e) => patch({ character: e.target.value })}
            />
            <Select
              label="Class"
              options={choices}
              value={draft.className}
              onChange={(className) => patch({ className })}
            />
            <Input
              label="Additional silver"
              type="number"
              min={0}
              placeholder="0"
              value={draft.silver || ''}
              onChange={(e) => patch({ silver: clip(e.target.value) })}
            />
            <Input
              label="Expenses"
              type="number"
              min={0}
              placeholder="0"
              value={draft.costs || ''}
              onChange={(e) => patch({ costs: clip(e.target.value) })}
            />
          </div>
          <div className="row cr-taxes">
            <Checkbox
              checked={draft.tax.valuePack}
              label="Value Pack"
              onChange={(valuePack) => patch({ tax: { ...draft.tax, valuePack } })}
            />
            <Checkbox
              checked={draft.tax.tradeBonus}
              label="Merchant Ring"
              onChange={(tradeBonus) => patch({ tax: { ...draft.tax, tradeBonus } })}
            />
            <Select
              aria-label="Family Fame"
              options={[
                { value: '0', label: 'No Fame bonus' },
                ...[0.5, 1, 1.5].map((v) => ({ label: 'Fame +' + v + '%', value: String(v) })),
              ]}
              value={String(draft.tax.fame)}
              onChange={(v) => patch({ tax: { ...draft.tax, fame: Number(v) } })}
            />
            <small>{payoutPercent(draft.tax).toFixed(3).replace(/0+$/, '').replace(/\.$/, '')}% market payout</small>
          </div>
          <label className="ui-field">
            <span>Session notes</span>
            <textarea
              value={draft.notes}
              className="ui-input"
              placeholder="Rotation, buffs or milestones…"
              maxLength={1800}
              rows={3}
              onChange={(e) => patch({ notes: e.target.value })}
            />
          </label>
        </Collapsible.Content>
      </Collapsible.Root>
    </section>
  )
}
function openCompact() {
  const pop = window.open(
    '/app?compact=1',
    'cronlineCompanion',
    'popup,width=530,height=810,scrollbars=yes,resizable=yes',
  )
  if (pop) pop.focus()
  else
    toast.info('Allow pop-ups to open the companion window.', {
      action: { label: 'Open here', onClick: () => location.assign('/app?compact=1') },
    })
}
function Workspace({
  compact,
  mode,
  selectMode,
  moved,
}: {
  compact: boolean
  mode: Activity
  selectMode: (mode: Activity) => void
  moved: () => void
}) {
  const { region, save, regional } = useLedger()
  const [saved, store] = useSaved<Draft>(draftKey(region, mode), emptyDraft)
  const [timer, change] = useSaved(clockKey, emptyClock)
  const clock = useMemo(() => readClock(timer), [timer])
  const otherTimer = !!clock.context?.region && clock.context.region !== region
  const timerSpot = otherTimer ? undefined : clock.context?.spot
  const { spots } = useCustomSpots()
  const raw = useMemo(() => draftSchema.safeParse(saved).data ?? emptyDraft, [saved])
  const isLife = mode === 'life'
  const lifeSkill =
    isLife && timerSpot && !raw.spot ? spots.find((s) => s.mode === 'life' && s.name === timerSpot)?.skill : undefined
  const { index: spotIndex, zones } = useCompanionZones(mode, lifeSkill ?? raw.life?.skill ?? 'Gathering')
  const { lookup } = useDropPrices(region)
  const zonePrice = (name: string) => {
    const vendor = spotIndex.get(name)?.trash
    return vendor ? (lookup(0, vendor.name)?.price ?? vendor.price) : 0
  }
  const draft = useMemo(() => {
    if (timerSpot && !raw.spot && !raw.trash && !raw.loot.length) {
      return {
        ...raw,
        spot: timerSpot,
        price: zonePrice(timerSpot),
        ...(lifeSkill ? { life: { ...(raw.life ?? emptyLife), skill: lifeSkill } } : {}),
      }
    }
    return raw
  }, [raw, timerSpot, lifeSkill, spotIndex, lookup])
  const patch: Patch = (values) =>
    store({ ...draft, ...values, runId: clock.context && !otherTimer ? clock.runId : undefined })
  const [prompt, show] = useState<Prompt>()
  const [selected, setSelected] = useState('')
  const [review, preview] = useState<{ session: Session; draft: Draft; clock: GrindClock }>()
  const confirmSession = review?.session
  const [base, setBase] = useState(() => newSession(region, mode))
  const now = useNow()
  const running = !otherTimer && clock.startedAt !== null
  const elapsed = otherTimer ? 0 : Math.floor(elapsedMs(clock, now) / 1000)
  const seconds = running || elapsed > 0 ? elapsed : draft.seconds
  const locked = !!clock.context && !otherTimer
  const session = sessionFor(base, draft, seconds)
  const amounts = totals(session)
  const currentSpot = spotIndex.get(draft.spot)
  const metrics = { draft, spot: currentSpot, seconds, net: amounts.net }
  const progress = goalProgress(metrics)
  const journal = { now, history: regional, current: session, draft, spots: spotIndex }
  function choose(name: string, reset = false) {
    if (!reset && draft.trash && name !== draft.spot) {
      setSelected(name)
      show('spot')
      return
    }
    patch({ spot: name, price: zonePrice(name), trash: 0 })
    if (clock.context && !otherTimer) change({ ...clock, context: { ...clock.context, spot: name || undefined } })
  }
  function play() {
    if (otherTimer) return
    if (running) {
      change(pauseClock(clock, Date.now()))
      return
    }
    if (clock.sound) enableChime()
    const at = Date.now()
    const initial = clock.elapsed === 0 && draft.seconds ? { ...clock, elapsed: draft.seconds * 1000 } : clock
    const next = startClock(initial, at, { mode, region, spot: draft.spot || undefined, date: at - initial.elapsed })
    moveSaved(
      [
        [draftKey(region, mode), { ...draft, seconds: 0, runId: next.runId }],
        [clockKey, next],
      ],
      'Unable to start the timer.',
    )
  }
  function clearedRecords(): [string, unknown][] {
    const next: [string, unknown][] = [[draftKey(region, mode), clearedDraft(draft, zonePrice(draft.spot))]]
    if (!otherTimer) next.push([clockKey, resetClock(clock)])
    return next
  }
  function finishReset() {
    setBase(newSession(region, mode))
    show(undefined)
  }
  function recordTime(row: Observation) {
    if (
      otherTimer ||
      !sameRun(clock, readClock(readSaved(clockKey, emptyClock))) ||
      !sameDraft(saved, readSaved(draftKey(region, mode), emptyDraft))
    ) {
      toast.warning('The active run changed. Review it before recording time.')
      return false
    }
    const previous = draft.observations ?? []
    const rows = observations.safeParse([...previous.filter((r) => r.id !== row.id), row])
    if (!rows.success) {
      toast.warning('Use up to 12 readings per session. Check the name and duration.')
      return false
    }
    const supplies = draft.supplies?.map((s) => (s.observation === row.id ? { ...s, used: row.active } : s))
    const next = { ...draft, supplies, observations: rows.data }
    if (sessionFor(base, next, seconds).notes.length > 2000) {
      toast.warning('Shorten the session notes before saving this reading.')
      return false
    }
    patch({ observations: rows.data, supplies })
    toast.success(previous.some((r) => r.id === row.id) ? 'Uptime updated' : 'Uptime added to Consumables')
    return true
  }
  function startReview() {
    if (otherTimer) {
      toast.warning('Switch to the timer’s region to save it.')
      return
    }
    if (!session.spot.trim()) {
      toast.warning('Choose a ' + activityPlaces[mode].toLowerCase() + ' before saving.')
      return
    }
    if (!isLife && session.level === 75 && session.exp > 0) {
      toast.warning('Check your EXP. Level 75 is the current cap.')
      return
    }
    if (seconds < 1) {
      toast.warning('Start the timer or enter the session duration.')
      return
    }
    if (draft.loot.some((l) => !l.item.trim() || l.quantity < 1)) {
      toast.warning('Enter a name and quantity for each item.')
      return
    }
    const paused = running ? pauseClock(clock, Date.now()) : clock
    const currentSeconds = running ? Math.floor(paused.elapsed / 1000) : seconds
    if (session.notes.length > 2000) {
      toast.warning(
        'Shorten the session notes by ' +
          (session.notes.length - 2000) +
          ' characters to include consumables and uptime.',
      )
      return
    }
    const value = sessionSchema.safeParse({
      ...session,
      seconds: currentSeconds,
      date: clock.context?.date ?? Date.now() - currentSeconds * 1000,
    })
    if (!value.success) {
      toast.error('Review item quantities, prices and session length.')
      return
    }
    if (running) change(paused)
    preview({ session: value.data, draft: saved, clock: paused })
    show('save')
  }
  function finish() {
    if (!review) return
    if (
      !sameRun(review.clock, readClock(readSaved(clockKey, emptyClock))) ||
      !sameDraft(review.draft, readSaved(draftKey(region, mode), emptyDraft))
    ) {
      show(undefined)
      toast.error('The timer or Companion draft changed. Review the latest values before saving.')
      return
    }
    if (save([review.session], undefined, clearedRecords())) {
      finishReset()
      toast.success('Session saved to the ' + region + ' journal', {
        action: { label: 'View journal', onClick: () => location.assign('/grind-tracker/user/summary') },
      })
    }
  }
  const isBlank = !hasProgress(draft) && !seconds
  const total = confirmSession && totals(confirmSession)
  return (
    <div className={clsx('cr-app', { compact })}>
      {compact ? (
        <div className="cr-compact-head">
          <img src="/crest.svg" width={33} height={33} alt="" />
          <strong>Companion</strong>
          <RegionMenu />
          <Button size="icon" aria-label="Open full companion" variant="ghost" asChild>
            <Link to="/app">
              <Maximize2 size={16} />
            </Link>
          </Button>
        </div>
      ) : (
        <PageTitle title="Companion" description="Time an activity, track loot and review the session before saving.">
          <Button asChild>
            <Link to="/grind-tracker/user/summary">
              <BookOpen size={16} />
              My journal
            </Link>
          </Button>
          <Button asChild>
            <Link to="/enhancing-simulator/workshop/overlay">
              <Monitor size={16} />
              Enhancement overlay
            </Link>
          </Button>
          {!otherTimer && (
            <StreamControls
              key={base.id}
              journal={journal}
              seconds={seconds}
              running={running}
              draft={draft}
              net={amounts.net}
            />
          )}
          {!otherTimer && (
            <Overlay
              metrics={{
                journal,
                now,
                seconds,
                net: amounts.net,
                hourly: amounts.hourly,
                trashHourly: amounts.trashHourly,
                draft,
                clock,
                play,
                spot: currentSpot,
              }}
            />
          )}
          <Button onClick={openCompact} variant="primary">
            <PictureInPicture2 size={16} />
            Open compact window
          </Button>
        </PageTitle>
      )}
      <div className="cr-layout">
        <div className="stack">
          <div className="cr-activity">
            {compact ? (
              <Select
                aria-label="Session type"
                value={mode}
                options={activityOptions}
                disabled={locked}
                onChange={(v) => selectMode(v as Activity)}
              />
            ) : (
              <Tabs
                aria-label="Session type"
                value={mode}
                options={activityOptions.map((opt) => ({ ...opt, disabled: locked && mode !== opt.value }))}
                onChange={(v) => selectMode(v as Activity)}
              />
            )}
            <UnfinishedRuns
              region={region}
              mode={mode}
              draft={draft}
              record={saved}
              clock={clock}
              seconds={seconds}
              net={amounts.net}
              moved={moved}
            />
          </div>
          {otherTimer && (
            <p className="cc-warning">
              The shared timer is on PC {clock.context?.region}. Switch back to continue that session. Your PC {region}{' '}
              drafts are separate.
            </p>
          )}
          <section className="cr-clock panel">
            <div className="cr-scene">
              <img alt="" src={art(activityArt[mode])} />
              <div className="cr-clock-body">
                <h2>
                  <Timer size={16} />
                  {running
                    ? activities[mode]
                    : locked || elapsed
                      ? 'Paused'
                      : seconds
                        ? 'Manual duration'
                        : mode === 'pve'
                          ? 'Grind timer'
                          : activities[mode] + ' timer'}
                  <span>PC {region}</span>
                </h2>
                <div className="cr-time" role="timer">
                  {countdown(seconds * 1000)}
                </div>
                <div className="row">
                  <Button variant="primary" disabled={otherTimer} onClick={play}>
                    {running ? (
                      <>
                        <Pause size={15} fill="currentColor" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play size={14} fill="currentColor" />
                        {locked || seconds ? 'Resume' : 'Start timer'}
                      </>
                    )}
                  </Button>
                  <Button
                    aria-label="Reset timer"
                    size="icon"
                    title="Reset timer"
                    disabled={otherTimer || (!locked && !running && !seconds)}
                    onClick={() => show('reset')}
                  >
                    <RotateCcw size={16} />
                  </Button>
                  <Button asChild variant="ghost">
                    <Link to={mode === 'pve' ? '/grind-timer' : '/grind-timer?mode=' + mode}>
                      <Settings2 size={15} />
                      Timer settings
                    </Link>
                  </Button>
                </div>
              </div>
            </div>
            {clock.target > 0 && <ProgressLine label="Timer target" value={seconds} total={clock.target} />}
            <div className="cr-stats">
              <div>
                <small>Net silver</small>
                <strong title={silver(amounts.net)}>{silver(amounts.net, true)}</strong>
              </div>
              <div>
                <small>Silver / hour</small>
                <strong title={silver(amounts.hourly)}>{seconds ? silver(amounts.hourly, true) : '—'}</strong>
              </div>
              <div>
                <small>{isLife ? 'Vendor items / hour' : 'Junk / hour'}</small>
                <strong>{seconds ? silver(amounts.trashHourly, true) : '—'}</strong>
              </div>
              <div>
                <small>Tax & costs</small>
                <strong>{silver(amounts.fees + amounts.costs, true)}</strong>
              </div>
            </div>
          </section>
          <div className="cr-place panel">
            {isLife && <LifeDetails draft={draft} patch={patch} region={region} locked={locked} />}
            <ZonePicker
              label={activityPlaces[mode]}
              zones={zones}
              value={draft.spot}
              choose={(name) => {
                if (name !== draft.spot) choose(name)
              }}
            />
            <Input
              type="number"
              min={0}
              max={10080}
              step={1}
              disabled={locked}
              label="Manual minutes"
              title={running || clock.elapsed ? 'Reset the timer to enter a manual duration' : 'Session length'}
              placeholder="Enter minutes"
              value={draft.seconds ? draft.seconds / 60 : ''}
              onChange={(e) => patch({ seconds: clip(e.target.value, 10080) * 60 })}
            />
            <Button onClick={startReview} disabled={otherTimer} variant="primary">
              <Save size={16} />
              Save session
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Clear session"
              title="Clear session"
              disabled={otherTimer || (isBlank && !locked && !running)}
              onClick={() => show('clear')}
            >
              <Trash2 size={16} />
            </Button>
          </div>
          {timerSpot && timerSpot !== draft.spot && (
            <div className="cc-form-row">
              <span className="cc-note">Your timer is set to {timerSpot}. This draft has a different spot.</span>
              <Button size="sm" onClick={() => choose(timerSpot)}>
                Use timer spot
              </Button>
            </div>
          )}
          {compact && <Goals metrics={metrics} patch={patch} />}
          <LootPanel
            life={isLife}
            spot={currentSpot}
            draft={draft}
            patch={patch}
            region={region}
            compact={compact}
            seconds={seconds}
            manual={!running && !clock.elapsed && draft.seconds > 0}
          />
          {!isLife && (
            <CombatDetails
              key={base.id}
              startedAt={otherTimer ? null : clock.startedAt}
              paused={!otherTimer && clock.startedAt === null && !!clock.context}
              combat={draft.combat}
              save={(combat) => patch({ combat })}
              seconds={seconds}
            />
          )}
          <SessionDetails draft={draft} patch={patch} />
        </div>
        <aside className="stack">
          <BossAndBuffs clock={clock} now={now} />
          {!compact && <Goals metrics={metrics} patch={patch} />}
          <SessionAlerts
            record={recordTime}
            progress={progress}
            running={running}
            runId={clock.runId}
            compact={compact}
          />
          {!compact && (
            <section className="panel cr-help" id="window-mirror">
              <h2>
                <Monitor size={18} />
                Second screen
              </h2>
              <p>Keep a cropped guide or map beside your game. Pick the window you want to show.</p>
              <WindowMirror />
              <ScreenAwake compact />
              <DesktopSetup />
            </section>
          )}
          <div className="panel cr-help">
            <h2>Reading a log</h2>
            <p>
              Choose <strong>Read log</strong> to paste loot, select a screenshot or share a window. Crop to the item
              lines and check the counts before adding loot.
            </p>
            <p>
              Use the overlay to keep timing while you play. Open its settings to reorder widgets and choose a color.
              Supported browsers can pin it above other windows.
            </p>
            <p>
              Text recognition runs in your browser. Session data follows your account settings. The reader never needs
              your game password.
            </p>
            <Link to="/sources#companion" className="cc-inline-link">
              Reader limits
              <ArrowUpRight size={14} />
            </Link>
          </div>
        </aside>
      </div>
      <Modal
        open={!!prompt}
        onOpenChange={(v) => !v && show(undefined)}
        title={
          prompt === 'reset'
            ? 'Reset the grind timer?'
            : prompt === 'clear'
              ? 'Clear this session?'
              : prompt === 'spot'
                ? 'Change ' + activityPlaces[mode].toLowerCase() + '?'
                : 'Save to grind tracker'
        }
        description={
          prompt === 'reset'
            ? 'This resets the shared grind timer and reminder progress. Your loot and consumable costs stay in the draft. Buff timers stop.'
            : prompt === 'clear'
              ? 'This clears the timer and unsaved drops, silver and costs. Your previous journal entries and goals are preserved.'
              : prompt === 'spot'
                ? 'The junk count and vendor price will reset for ' + selected + '. Other items stay in your draft.'
                : 'Check your session summary. Saved runs stay private unless you publish them from the journal.'
        }
      >
        {prompt === 'save' && confirmSession && total && (
          <div className="cr-review">
            <h3>
              <Swords size={17} />
              {confirmSession.spot}
            </h3>
            <div>
              Activity{' '}
              <strong>
                {activities[mode]}
                {isLife ? ' · ' + confirmSession.skill : ''}
              </strong>
            </div>
            {isLife && (
              <div>
                Mastery / energy spent{' '}
                <strong>
                  {silver(confirmSession.mastery)} / {silver(confirmSession.energy)}
                </strong>
              </div>
            )}
            <div>
              Duration <strong>{countdown(confirmSession.seconds * 1000)}</strong>
            </div>
            <div>
              {isLife ? 'Vendor items' : 'Junk loot'} <strong>{silver(confirmSession.trash)}</strong>
            </div>
            {!!confirmSession.kills && (
              <div>
                Monsters killed <strong>{silver(confirmSession.kills)}</strong>
              </div>
            )}
            {!!confirmSession.exp && (
              <div>
                EXP gained at level {confirmSession.level} <strong>{confirmSession.exp}%</strong>
              </div>
            )}
            <div>
              Gross silver <strong>{silver(total.gross)}</strong>
            </div>
            {!!draft.supplies?.length && (
              <div>
                Consumables included in expenses <strong>{silver(supplyCost(draft.supplies))}</strong>
              </div>
            )}
            <div>
              Tax & expenses <strong>−{silver(total.fees + total.costs)}</strong>
            </div>
            <div>
              Net silver <strong>{silver(total.net)}</strong>
            </div>
            <div>
              Silver / hour <strong>{silver(total.hourly)}</strong>
            </div>
            {!!total.unpriced && (
              <p>
                <Coins size={15} />
                {total.unpriced} unpriced item types count as zero silver.
              </p>
            )}
          </div>
        )}
        <div className="row cc-actions-end">
          <Button onClick={() => show(undefined)}>Cancel</Button>
          <Button
            variant={prompt === 'save' ? 'primary' : 'danger'}
            onClick={() => {
              if (prompt === 'save') finish()
              if (prompt === 'clear' && moveSaved(clearedRecords(), 'Unable to clear the session.')) finishReset()
              if (
                prompt === 'reset' &&
                moveSaved(
                  [
                    [draftKey(region, mode), detachedDraft(draft, seconds)],
                    [clockKey, resetClock(clock)],
                  ],
                  'Unable to reset the timer.',
                )
              )
                show(undefined)
              if (prompt === 'spot') {
                choose(selected, true)
                show(undefined)
              }
            }}
          >
            {prompt === 'save'
              ? 'Save to journal'
              : prompt === 'spot'
                ? 'Change spot'
                : prompt === 'clear'
                  ? 'Clear session'
                  : 'Reset timer'}
          </Button>
        </div>
      </Modal>
    </div>
  )
}
export default function Companion() {
  const [params] = useSearchParams()
  const [revision, resetWorkspace] = useState(0)
  const profile = useProfile(),
    region = useRegion()
  const [timer] = useSaved(clockKey, emptyClock)
  const [activity, select] = useSaved<Activity>('companion.activity.' + region, 'pve')
  const { context } = useMemo(() => readClock(timer), [timer])
  const active = context && (!context.region || context.region === region) ? context.mode : undefined
  const mode = active ?? activitySchema.safeParse(activity).data ?? 'pve'
  useEffect(() => {
    if (active && activity !== active) select(active)
  }, [active, activity, select])
  return (
    <Workspace
      key={(profile?.id ?? 'guest') + region + mode + revision}
      mode={mode}
      selectMode={select}
      moved={() => resetWorkspace((v) => v + 1)}
      compact={params.get('compact') === '1'}
    />
  )
}
