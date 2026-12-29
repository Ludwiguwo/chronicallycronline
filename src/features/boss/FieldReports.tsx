import { useCallback, useMemo, useReducer, useRef, useState, type FormEvent } from 'react'
import { Crosshair, Fish, Plus, ScanText, Swords } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check, Empty, Input, Modal, Select, Tabs } from '@/components/ui'
import { ReportingAlerts } from './AlarmControls'
import { BannerReader } from './BannerReader'
import {
  bannerInbox,
  bannerIssue,
  emptyInbox,
  fieldSubmission,
  freshBanner,
  needsBannerRefresh,
  type Banner,
} from './banner'
import { useBoard } from './board'
import { fieldBoard, fieldNames, fieldTargets, isHunt, placeKey, type FieldReport, type FieldTarget } from './reports'
import { BoardStatusLine, ReportActions, SignIn, Source, age, wiki, type Clock } from './ui'

const targetOptions = fieldNames.map((name) => ({ value: name, label: name }))
const targets = [{ value: 'all', label: 'All targets' }, ...targetOptions]
type FieldFeed = ReturnType<typeof useBoard<'field-reports'>>
type Draft = { target: FieldTarget; channel: string; area: string; landmark?: string; banner?: Banner }

const followUps: Partial<Record<FieldTarget, string>> = {
  'Dastard Bheg': 'Red Nose follows 3 minutes after the kill.',
  'Red Nose': 'Dim Tree Spirit follows 3 minutes after the kill.',
  'Giant Mudster': 'Katzvariak follows 5 minutes after the kill.',
}

function SubmitField({
  feed,
  initial,
  active,
  close,
  posted,
}: {
  feed: FieldFeed
  initial: Draft
  active: boolean
  close: () => void
  posted: () => void
}) {
  const [target, setTarget] = useState(initial.target)
  const [channel, setChannel] = useState(initial.channel)
  const [area, setArea] = useState(initial.area)
  const [landmark, setLandmark] = useState(initial.landmark ?? '')
  const [status, setStatus] = useState('alive')
  const [hp, setHp] = useState('')
  const [verified, setVerified] = useState(false)
  const posting = useRef(false)
  const { banner } = initial
  const locations = fieldTargets[target]
  const fixedArea = !banner && locations.length === 1
  const location = fixedArea ? locations[0] : area
  const now = Date.now()
  const warning = banner && bannerIssue(banner, active, channel, location, feed, now)
  const needsRefresh = banner && active && freshBanner(banner.at, now) && needsBannerRefresh(banner, feed, now)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (posting.current || feed.busy || !feed.signedIn) return
    const result = fieldSubmission(
      {
        target,
        channel,
        area: location,
        status,
        landmark,
        hp: status === 'defeated' ? 0 : status === 'alive' && hp ? Number(hp) : null,
      },
      banner && { item: banner, active, verified, board: feed, now: Date.now() },
    )
    if ('error' in result) {
      toast.error(result.error)
      return
    }
    posting.current = true
    try {
      if (await feed.add(result.data)) posted()
    } finally {
      posting.current = false
    }
  }
  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open && !(banner && feed.busy)) close()
      }}
      title="Report a field sighting"
      description={'PC ' + feed.region + ' · Share what you see now. Your name, channel and location will be public.'}
    >
      {!feed.signedIn ? (
        <SignIn action="post field sightings" />
      ) : (
        <form className="stack" onSubmit={submit}>
          <Select
            label="Target"
            value={target}
            options={targetOptions}
            disabled={!!banner}
            onChange={(v) => {
              setTarget(v as FieldTarget)
              setArea('')
              setLandmark('')
              setHp('')
            }}
          />
          {banner ? (
            <div className="bo-line bo-banner-match">
              <ScanText size={17} />
              {banner.mentionedArea
                ? 'Location in banner · ' + banner.mentionedArea
                : 'Appearance detected · Check the location in-game'}
            </div>
          ) : (
            <Tabs
              className="bo-segment bo-health-status"
              aria-label="Observed status"
              value={status}
              onChange={setStatus}
              options={[
                { value: 'alive', label: 'Seen' },
                { value: 'defeated', label: 'Defeated' },
                { value: 'despawned', label: 'Gone' },
              ]}
            />
          )}
          <div className="bo-field-pair">
            <Input
              required
              label="Server channel"
              placeholder="Balenos-1"
              minLength={2}
              maxLength={40}
              value={channel}
              onChange={(e) => {
                setChannel(e.target.value)
                setVerified(false)
              }}
            />
            {status === 'alive' && (
              <Input
                label="HP remaining (%)"
                type="number"
                step={1}
                min={1}
                max={100}
                value={hp}
                onChange={(e) => setHp(e.target.value)}
                placeholder="Optional"
              />
            )}
          </div>
          <Select
            label={isHunt(target) ? 'Hunting route' : 'Area'}
            value={location}
            onChange={(value) => {
              setArea(value)
              setVerified(false)
            }}
            placeholder="Choose a location"
            disabled={fixedArea}
            options={locations.map((name) => ({ value: name, label: name }))}
          />
          <Input
            label="Nearby landmark or direction"
            placeholder="Optional"
            maxLength={60}
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
          />
          <p className="bo-note">
            A sighting stays recent for 10 minutes. A defeated or gone report clears that target on this channel
            {isHunt(target) && ' and route'}.
          </p>
          {banner &&
            (warning ? (
              <div className="row">
                {needsRefresh && feed.loading ? (
                  <p className="bo-note" role="status">
                    Checking recent sightings…
                  </p>
                ) : (
                  <p className="bo-caution" role="alert">
                    {warning}
                  </p>
                )}
                {needsRefresh && !feed.loading && (
                  <Button size="sm" onClick={() => void feed.refresh()}>
                    Refresh sightings
                  </Button>
                )}
              </div>
            ) : (
              <Check
                checked={verified}
                onChange={setVerified}
                disabled={!channel.trim() || !location}
                label={'I verified this current appearance, channel and location in-game on PC ' + feed.region + '.'}
              />
            ))}
          <div className="row bo-end">
            <Button onClick={close} disabled={!!banner && feed.busy}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={feed.busy}
              disabled={!channel.trim() || !location || (!!banner && (!verified || !!warning))}
            >
              Post sighting
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}

function fieldLabel({ data }: FieldReport) {
  if (data.status === 'defeated') return 'Defeated'
  if (data.status === 'despawned') return 'Gone'
  return data.hp === null ? 'Seen' : 'Seen · ' + data.hp + '% HP'
}

export default function FieldReports({ clock, now }: { clock: Clock; now: number }) {
  const feed = useBoard('field-reports')
  const [target, setTarget] = useState('all')
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('recent')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [reader, setReader] = useState(false)
  const [inbox, dispatch] = useReducer(bannerInbox, emptyInbox)
  const closeReader = useCallback(() => {
    setReader(false)
    dispatch({ type: 'clear' })
    setDraft((current) => (current?.banner ? null : current))
  }, [])
  const [limit, setLimit] = useState(12)
  const { recent, history } = useMemo(() => fieldBoard(feed.entries, now), [feed.entries, now])
  const active = mode === 'recent'
  const filtered = target !== 'all' || !!query
  const list = (active ? recent : history).filter(
    ({ data }) =>
      (target === 'all' || target === data.target) &&
      [data.channel, data.area, data.landmark ?? ''].some((v) => placeKey(v).includes(placeKey(query))),
  )
  const report = () =>
    setDraft({ target: target === 'all' ? 'Blue Whale' : (target as FieldTarget), channel: '', area: '' })
  return (
    <section className="panel bo-block bo-fields" id="field-reports" aria-label="Field boss and hunting reports">
      <div className="bo-between">
        <div>
          <h2 className="bo-line">
            <Crosshair size={19} />
            Field bosses &amp; hunts
          </h2>
          <small>PC {feed.region} · Channel sightings from players, including blue whales.</small>
        </div>
        <div className="row">
          <ReportingAlerts kind="field" />
          <Button
            aria-expanded={reader}
            aria-controls={reader ? 'bo-banner-reader' : undefined}
            className={reader ? 'bo-picked' : undefined}
            onClick={() => (reader ? closeReader() : setReader(true))}
          >
            <ScanText size={16} />
            Banner reader
          </Button>
          <Button variant="primary" onClick={report}>
            <Plus size={16} />
            Report sighting
          </Button>
        </div>
      </div>
      {reader && (
        <BannerReader
          region={feed.region}
          now={now}
          inbox={inbox}
          dispatch={dispatch}
          close={closeReader}
          review={(banner) => {
            if (feed.signedIn && needsBannerRefresh(banner, feed, Date.now())) void feed.refresh()
            setDraft({ target: banner.target, channel: '', area: '', banner })
          }}
        />
      )}
      <div className="bo-between bo-field-controls">
        <Tabs
          className="bo-segment"
          value={mode}
          onChange={(v) => {
            setMode(v)
            setLimit(12)
          }}
          aria-label="Field sighting history"
          options={[
            { value: 'recent', label: 'Recent' + (feed.checked ? ' · ' + recent.length : '') },
            { value: 'history', label: '24h history' },
          ]}
        />
        <div className="row bo-filters">
          <Select
            aria-label="Filter field targets"
            value={target}
            options={targets}
            onChange={(v) => {
              setTarget(v)
              setLimit(12)
            }}
          />
          <Input
            type="search"
            maxLength={60}
            value={query}
            aria-label="Filter field sightings by channel or area"
            placeholder="Channel or area"
            onChange={(e) => {
              setQuery(e.target.value)
              setLimit(12)
            }}
          />
        </div>
      </div>
      <BoardStatusLine now={now} feed={feed} refreshLabel="Refresh field sightings" />
      {list.length ? (
        <div className="bo-report-list">
          {list.slice(0, limit).map((row) => {
            const { data } = row
            const Icon = isHunt(data.target) ? (data.target === 'Blue Whale' ? Fish : Crosshair) : Swords
            return (
              <article className="bo-field-entry" key={row.id}>
                <span className="bo-buff-icon">
                  <Icon size={20} />
                </span>
                <div className="bo-grow">
                  <strong>{data.target}</strong>
                  <small>
                    {data.area}
                    {data.landmark && ' · ' + data.landmark}
                  </small>
                  {data.status === 'defeated' && followUps[data.target] && <small>{followUps[data.target]}</small>}
                </div>
                <div className="bo-grow">
                  <strong>{data.channel}</strong>
                  <small>Reported by {row.author}</small>
                </div>
                <div className="bo-align-end">
                  <strong className={active ? 'bo-positive' : 'muted'}>{fieldLabel(row)}</strong>
                  <small title={clock.stamp(row.createdAt)}>
                    {active ? age(row.createdAt, now) : clock.when(row.createdAt, now)}
                  </small>
                </div>
                <div className="bo-line">
                  {feed.signedIn && active && (
                    <Button
                      size="sm"
                      onClick={() => setDraft(data)}
                      aria-label={'Update ' + data.target + ' on ' + data.channel}
                    >
                      Update
                    </Button>
                  )}
                  <ReportActions
                    feed={feed}
                    row={row}
                    allowConfirm={false}
                    removeNote="Everyone will lose this sighting. An earlier report may become visible again."
                  />
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <Empty
          title={
            !feed.checked
              ? feed.error
                ? 'Sightings unavailable'
                : 'Checking sightings…'
              : filtered
                ? 'No matching sightings'
                : active
                  ? 'No recent sightings'
                  : 'No sightings in the last 24 hours'
          }
          description={
            filtered
              ? 'Try another target, channel or area.'
              : 'Report the channel and location from the in-game announcement or hunting icon.'
          }
        >
          {filtered ? (
            <Button
              onClick={() => {
                setTarget('all')
                setQuery('')
              }}
            >
              Clear filters
            </Button>
          ) : (
            !feed.signedIn && <SignIn action="report field sightings" />
          )}
        </Empty>
      )}
      {limit < list.length && (
        <Button className="bo-load" onClick={() => setLimit((n) => n + 12)}>
          Show more sightings
        </Button>
      )}
      <div className="bo-between bo-week-foot">
        <span>Recent sightings expire after 10 minutes. Times in {clock.zone.replaceAll('_', ' ')}.</span>
        <div className="row">
          <Source url={wiki(113)}>Field bosses</Source>
          <Source url={wiki(74)}>Hunting</Source>
        </div>
      </div>
      {draft && (
        <SubmitField
          feed={feed}
          initial={draft}
          active={!draft.banner || inbox.pending.includes(draft.banner)}
          close={() => setDraft(null)}
          posted={() => {
            if (draft.banner) dispatch({ type: 'dismiss', item: draft.banner })
            setDraft(null)
          }}
        />
      )}
    </section>
  )
}
