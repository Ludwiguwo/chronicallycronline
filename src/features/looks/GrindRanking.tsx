import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowDown, ArrowUpRight, ListPlus, Plus, RotateCw, ShieldCheck } from 'lucide-react'
import { Button, Check, Input, Modal, Select, Tabs } from '@/components/ui'
import { useRegion } from '@/lib/state'
import type { Sample, TierMetric } from '@/features/grind/insights'
import { dateLabel, newId, options } from './common'
import { filterBoard, matchesRanking, ranked, rankingZone, rankingZones, type TierList } from './tierModel'
import { useTierDrafts } from './tierDrafts'
import { grindPath, tierPath } from './tierPaths'
import { publishedTierSchema } from './creatorModel'
import { tierKind, useBoard } from './sharing'
import { ListCard, PublicTierCard } from './TierCard'
import { useBookmarks } from './Community'
import { prepareGrindReview, reviewedDraft, type GrindReview } from './grindRankingModel'
import './common.css'
import './tiers.css'
import './grindRanking.css'

const pageSize = 5

export function GrindLibrary() {
  const region = useRegion()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const mine = params.get('view') === 'mine'
  const spot = rankingZone(params.get('spot'))
  const from = grindPath(spot, mine)
  const [query, search] = useState('')
  const [sort, order] = useState('Popular')
  const [limit, show] = useState(pageSize)
  const board = useBoard(tierKind, publishedTierSchema, { region }, !mine)
  const bookmarks = useBookmarks(tierKind)
  const { lists } = useTierDrafts()
  const filters = { category: 'PvE', spot, query, sort, top: '', days: 0 }
  const posts = filterBoard(board.entries, filters).filter((entry) => ranked(entry.data).length > 0)
  const drafts = lists.filter((record) => record.list.category === 'PvE')
  const own = drafts.filter((record) => matchesRanking(record.list, filters))
  const total = mine ? own.length : posts.length
  const visit = (zone: string, local: boolean) => {
    show(pageSize)
    navigate(!zone && !local ? grindPath() + '?view=reports' : grindPath(zone, local), { replace: true, preventScrollReset: true })
  }
  const browse = tierPath(mine ? '/tier-list/mine' : '/tier-list', 'PvE', spot)
  const create = tierPath('/tier-list/create', 'PvE', spot)
  return (
    <section className="lk-page lk-grind-library stack" aria-label="Player PvE rankings">
      <div className="row lk-between">
        <div>
          <h2>Grind tier lists</h2>
          <p className="muted">Player rankings for PvE · {mine ? 'Private drafts' : region + ' community'}</p>
        </div>
        <div className="row">
          <Button variant="ghost" size="sm" asChild>
            <a href="#grind-performance">
              <ArrowDown /> Session performance
            </a>
          </Button>
          <Button asChild size="sm">
            <Link to={browse} state={{ from }}>
              Browse all tier lists <ArrowUpRight />
            </Link>
          </Button>
          <Button asChild variant="primary" size="sm">
            <Link to={create} state={{ from }}>
              <Plus /> Create tier list
            </Link>
          </Button>
        </div>
      </div>
      <div className="gr-toolbar">
        <Tabs
          aria-label="Grind ranking library"
          value={mine ? 'mine' : 'community'}
          onChange={(value) => {
            search('')
            visit(spot, value === 'mine')
          }}
          options={[
            { value: 'community', label: 'Player lists' },
            { value: 'mine', label: 'My drafts · ' + drafts.length },
          ]}
        />
        <div className="row lk-tools lk-grind-tools">
          <Input
            type="search"
            aria-label="Search grind rankings"
            placeholder={mine ? 'Search titles' : 'Title or creator'}
            value={query}
            onChange={(e) => {
              search(e.target.value)
              show(pageSize)
            }}
          />
          <Select
            aria-label="Filter rankings by zone"
            className="lk-zone-select"
            value={spot}
            options={options(rankingZones, 'All zones')}
            onChange={(value) => visit(value, mine)}
          />
          {!mine && (
            <>
              <Select
                aria-label="Sort grind rankings"
                options={options(['Popular', 'Newest'])}
                value={sort}
                onChange={(value) => {
                  order(value)
                  show(pageSize)
                }}
              />
              <Button
                size="icon"
                aria-label="Refresh player lists"
                title="Refresh player lists"
                loading={board.loading}
                onClick={board.refresh}
              >
                <RotateCw />
              </Button>
            </>
          )}
        </div>
      </div>
      {board.loading ? (
        <p className="muted" role="status">
          Loading player lists…
        </p>
      ) : board.error ? (
        <div className="row lk-between panel lk-pad">
          <span role="alert">Player lists unavailable. {board.error}</span>
          <Button size="sm" onClick={board.refresh}>
            Retry
          </Button>
        </div>
      ) : !total ? (
        <div className="row lk-between panel lk-pad">
          <span className="muted" role="status">
            {query || spot
              ? 'No matching PvE lists.'
              : mine
                ? 'No PvE drafts yet. Start a ranking or use your session results below.'
                : 'No PvE lists among the latest 100 rankings in ' +
                  region +
                  '. Create one or start from your sessions below.'}
          </span>
          {(query || spot) && (
            <Button
              size="sm"
              onClick={() => {
                search('')
                visit('', mine)
              }}
            >
              Clear ranking filters
            </Button>
          )}
        </div>
      ) : (
        <div className="stack lk-grind-cards">
          {mine
            ? own
                .slice(0, limit)
                .map(({ id, list, updated }, index) => (
                  <ListCard
                    key={id}
                    list={list}
                    from={from}
                    to={'/tier-list/edit/' + id}
                    index={index}
                    subtitle={'Draft · ' + dateLabel(updated)}
                  />
                ))
            : posts
                .slice(0, limit)
                .map((entry, index) => (
                  <PublicTierCard key={entry.id} entry={entry} index={index} from={from} bookmarks={bookmarks} />
                ))}
          <div className="row lk-between">
            <span className="gr-caption" role="status">
              Showing {Math.min(total, limit)} of {total}{' '}
              {mine ? 'matching drafts' : 'matches among the latest 100 regional rankings'}
            </span>
            {total > pageSize && (
              <div className="row">
                {limit > pageSize && (
                  <Button variant="ghost" size="sm" onClick={() => show(pageSize)}>
                    Show fewer
                  </Button>
                )}
                {limit < total && (
                  <Button size="sm" onClick={() => show(limit + pageSize)}>
                    Show {Math.min(total - limit, pageSize)} more
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  )
}

export function ReviewContents({
  review,
  onClose,
  onSave,
}: {
  review: GrindReview
  onClose: () => void
  onSave: (draft: TierList) => void
}) {
  const [mode, setMode] = useState<TierList['mode']>(review.initial)
  const [title, setTitle] = useState(review.classes.list.title)
  const [includeZone, include] = useState(false)
  const selected = review[mode]!
  const draft = reviewedDraft(review, mode, title, includeZone)
  return (
    <div className="stack lk-grind-review">
      {review.specs && (
        <Tabs
          aria-label="Review grouping"
          value={mode}
          onChange={(v) => setMode(v as TierList['mode'])}
          options={[
            { value: 'specs', label: 'Specializations · ' + review.specs.count },
            { value: 'classes', label: 'Whole classes · ' + review.classes.count },
          ]}
        />
      )}
      {review.specs && mode === 'classes' && (
        <p className="muted">
          {review.initial === 'classes' && 'Fewer than two groups have a matching specialization. '}
          Whole classes recalculate the same metric and minimum hours across all styles of each class.
        </p>
      )}
      {!!selected.omitted && (
        <p role="status" className="gr-warning">
          {selected.omitted} ranked {selected.omitted === 1 ? 'group has' : 'groups have'} no matching{' '}
          {mode === 'specs' ? 'specialization' : 'class'} card and will be omitted.
        </p>
      )}
      <Input
        label="Draft title"
        maxLength={100}
        value={title}
        aria-invalid={!title.trim()}
        onChange={(e) => setTitle(e.target.value)}
      />
      {!title.trim() && (
        <p role="status" className="muted">
          Enter a title to save the draft.
        </p>
      )}
      {review.spot && <Check label={'Add zone tag · ' + review.spot} checked={includeZone} onChange={include} />}
      <div className="lk-grind-preview" aria-label="Proposed placements" role="group" tabIndex={0}>
        {selected.list.rows.map((row) => (
          <div key={row.id}>
            <strong style={{ color: row.color }}>{row.label}</strong>
            <span>{row.slots.length ? row.slots.join('  /  ') : '—'}</span>
          </div>
        ))}
      </div>
      {selected.count < 2 && (
        <p role="status" className="muted">
          At least two eligible groups with matching cards are needed. Try another grouping or change the filters.
        </p>
      )}
      <p className="muted lk-grind-privacy">
        <ShieldCheck aria-hidden size={18} />
        Only the title, placements and optional catalog zone go into My lists. Rates, dates, session details and custom
        spot names stay out. Publishing is a separate step in the editor.
      </p>
      <div className="row lk-end">
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="primary" disabled={!draft} onClick={() => draft && onSave(draft)}>
          Save &amp; edit draft
        </Button>
      </div>
    </div>
  )
}

export function FromPerformance({
  samples,
  bySpec,
  metric,
  hours,
  spot,
  enabled,
  days,
  source,
}: {
  samples: Sample[]
  bySpec: boolean
  metric: TierMetric
  hours: number
  spot: string
  enabled: boolean
  days: number
  source: 'personal' | 'league'
}) {
  const [review, setReview] = useState<GrindReview>()
  const { save } = useTierDrafts()
  const navigate = useNavigate()
  const region = useRegion()
  const close = () => setReview(undefined)
  return (
    <>
      <Button disabled={!enabled} onClick={() => setReview(prepareGrindReview(samples, bySpec, metric, hours, spot))}>
        <ListPlus size={16} /> Create from results
      </Button>
      {review && (
        <Modal
          open
          onOpenChange={(open) => {
            if (!open) close()
          }}
          title="Review PvE tier list"
          description={
            <>
              {source === 'league' ? region + ' league' : 'My sessions'} · {review.metricLabel} ·{' '}
              {days ? 'Last ' + days + ' days' : 'All time'} · {hours ? hours + 'h minimum' : 'Any sample size'} ·{' '}
              {spot ? rankingZone(spot) || 'Custom spot' : 'All spots'}
            </>
          }
          className="lk-grind-modal"
        >
          <ReviewContents
            review={review}
            onClose={close}
            onSave={(draft) => {
              const key = newId()
              if (save(draft, key)) {
                close()
                navigate('/tier-list/edit/' + key, { state: { from: grindPath(draft.grindSpot, true) } })
              }
            }}
          />
        </Modal>
      )}
    </>
  )
}
