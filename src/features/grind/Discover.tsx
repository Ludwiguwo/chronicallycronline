import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  BookOpen,
  ChevronRight,
  Copy,
  Download,
  Ellipsis,
  Heart,
  History,
  Library,
  LockKeyhole,
  MapPinned,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Send,
  Timer,
  Trash2,
} from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { toast } from 'sonner'
import { Button, Empty, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { errorMessage } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { playerPath } from '@/lib/player'
import { silver } from '@/lib/format'
import { useAuth, useProfile } from '@/lib/state'
import { boardPath, likePost, useBoardData, usePosts, withdrawPost } from './boards'
import { dateLabel, options, tracker, unique } from './common'
import {
  customSpotsSchema,
  matchesSpot,
  postId as postIdSchema,
  rankSpots,
  readSpotBoard,
  readSpotPost,
  type CustomSpot,
  type Definition,
  type SpotPost,
} from './community'
import { groupStats, timeLabel } from './insights'
import { SignIn } from './LeagueShare'
import Nav from './Nav'
import { activities, activeActivity, trackerChoice, type Activity } from './session'
import {
  activityChoices,
  DefinitionPreview,
  ImportedLabel,
  PublishDefinition,
  SpotDrop,
  SpotForm,
  type SpotRequest,
} from './SpotDefinition'
import { useCustomSpots, useGrind } from './state'

type Removal = { postId: string; name?: string } | { privateId: string; name: string; published: boolean }
type Sort = 'popular' | 'recent' | 'name'
type Row =
  { data: Definition; post: SpotPost; private?: never } | { data: Definition; private: CustomSpot; post?: never }
const sections = [
  { value: 'community', label: 'Community' },
  { value: 'library', label: 'My library' },
  { value: 'mine', label: 'My posts' },
]

function SpotCard({ row, open, children }: { row: Row; open: () => void; children: ReactNode }) {
  const { data, post } = row
  return (
    <article className="panel gr-community-spot">
      <div className="gr-card-heading">
        <div className="gr-field-note">
          <span className="gr-caption">
            {[data.skill ?? activities[data.mode], data.territory].filter(Boolean).join(' · ')}
          </span>
          <h3>
            <Button className="gr-text-button" variant="ghost" onClick={open}>
              {data.name}
              <ChevronRight size={14} />
            </Button>
          </h3>
          <span className="gr-caption">
            {post
              ? post.author + ' · ' + dateLabel(post.createdAt)
              : (row.private.sourceId ? 'Imported copy' : 'Private') + ' · ' + dateLabel(row.private.updatedAt)}
          </span>
        </div>
        {post ? <MapPinned size={20} /> : <LockKeyhole size={18} />}
      </div>
      {data.description && <p className="gr-card-text">{data.description}</p>}
      <div className="row gr-card-facts">
        {!!data.ap && <span>{data.ap} AP</span>}
        {!!data.dp && <span>{data.dp} DP</span>}
        {(data.price > 0 || data.vendor) && (
          <span>
            {data.vendor || 'Vendor loot'}
            {data.price ? ' · ' + silver(data.price) + ' silver' : ''}
          </span>
        )}
      </div>
      {!!data.drops.length && (
        <div className="row gr-card-drops">
          {data.drops.slice(0, 3).map((name) => (
            <SpotDrop key={name} name={name} />
          ))}
          {data.drops.length > 3 && (
            <Button variant="ghost" size="sm" onClick={open}>
              +{data.drops.length - 3} more
            </Button>
          )}
        </div>
      )}
      <div className="gr-card-actions">{children}</div>
    </article>
  )
}

export default function Discover() {
  const { region, edit, personal } = useGrind()
  const profile = useProfile()
  const library = useCustomSpots()
  const [params, setParams] = useSearchParams()
  const view = sections.find((s) => s.value === params.get('view'))?.value ?? 'community'
  const mine = view === 'mine'
  const local = view === 'library'
  const [revision, setRevision] = useState(0)
  const [query, setQuery] = useState('')
  const [mode, setMode] = useState('')
  const [territory, setTerritory] = useState('')
  const [sort, setSort] = useState<Sort>('popular')
  const [count, setCount] = useState(24)
  const [request, setRequest] = useState<SpotRequest>()
  const [sharing, setSharing] = useState<CustomSpot>()
  const [remove, setRemove] = useState<Removal>()
  const [busy, setBusy] = useState('')
  const authorFilter = mine && profile ? '&userId=' + encodeURIComponent(profile.id) : ''
  const board = useBoardData(
    !local && (!mine || !!profile),
    boardPath('grind-spots') + '?region=' + region + '&limit=500' + authorFilter,
    readSpotBoard,
    revision,
  )
  const inventory = usePosts('grind-spots', mine || (local && library.spots.some((s) => !!s.publicationId)), revision)
  const results = useMemo(() => {
    const source = board.data?.entries ?? []
    return rankSpots(mine ? source.filter((r) => r.mine && r.userId === profile?.id) : source, sort)
  }, [board.data, mine, profile?.id, sort])
  const hidden = mine ? inventory.posts.filter((p) => !results.some((r) => r.id === p.id)) : []
  const rows: Row[] = local
    ? [...library.spots]
        .sort((a, b) => (sort === 'name' ? a.name.localeCompare(b.name) : b.updatedAt - a.updatedAt))
        .map((spot) => ({ data: spot, private: spot }))
    : results.map((post) => ({ post, data: post.data }))
  const territories = unique(rows.map((r) => r.data.territory))
  const visible = rows.filter(
    (r) =>
      (mine || local || activeActivity(r.data.mode)) && matchesSpot(r.data, query, mode, territory, r.post?.author),
  )
  const loading = board.loading || (mine && inventory.loading)
  const error = board.error ?? inventory.error
  const selected = params.get('spot')
  const visibleRow = rows.find((row) => selected === (row.post?.id ?? row.private?.id))
  const directId =
    !visibleRow && !local && !loading && (!mine || !!profile) ? postIdSchema.safeParse(selected).data : undefined
  const direct = useBoardData(!!directId, boardPath('grind-spots') + '/' + (directId ?? ''), readSpotPost, revision)
  const directPost =
    direct.data?.id === directId && (!mine || (direct.data?.mine && direct.data.userId === profile?.id))
      ? direct.data
      : undefined
  const active: Row | undefined =
    visibleRow ?? (directPost?.region === region ? { post: directPost, data: directPost.data } : undefined)
  const stats = useMemo(
    () => new Map(groupStats(personal, (s) => s.mode + '/' + s.spot).map((s) => [s.label, s])),
    [personal],
  )
  const refresh = () => setRevision((v) => v + 1)
  function clear() {
    setQuery('')
    setMode('')
    setTerritory('')
    setCount(24)
  }
  function changeView(next: string) {
    clear()
    setParams({ view: next }, { replace: true })
  }
  function show(id?: string) {
    setParams(id ? { view, spot: id } : { view }, { replace: true })
  }
  function openForm(next: SpotRequest) {
    if (selected) show()
    setRequest(next)
  }
  function addSpot() {
    openForm({ mode: mode ? (mode as Activity) : 'pve' })
  }
  function askRemove(next: Removal) {
    if (selected) show()
    setRemove(next)
  }
  function existing(post: SpotPost) {
    return library.spots.find((s) => s.sourceId === post.id || s.publicationId === post.id)
  }
  function published(spot: CustomSpot) {
    return profile &&
      spot.publicationId &&
      (!inventory.data || inventory.posts.some((post) => post.id === spot.publicationId))
      ? spot.publicationId
      : undefined
  }
  function updateLibrary(update: (rows: CustomSpot[]) => CustomSpot[]) {
    // A publish/withdraw request may overlap another tab saving a new private definition.
    library.setSaved((current) => {
      const previous = customSpotsSchema.safeParse(current)
      const next = previous.success && customSpotsSchema.safeParse(update(previous.data))
      if (next && next.success) return next.data
      toast.warning('Could not update your private library. Manage public snapshots in My posts.')
      return current
    })
  }
  async function like(post: SpotPost) {
    if (!profile) {
      toast('Sign in from Settings to like spots.')
      return
    }
    setBusy(post.id)
    try {
      await likePost('grind-spots', post.id)
      refresh()
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function confirmRemoval() {
    if (!remove || busy) return
    if ('privateId' in remove) {
      if (library.corrupt) return
      updateLibrary((rows) => rows.filter((s) => s.id !== remove.privateId))
      setRemove(undefined)
      toast.success('Private spot removed. Existing sessions are unchanged.')
      return
    }
    if (!profile) return
    setBusy(remove.postId)
    try {
      await withdrawPost('grind-spots', remove.postId)
      if (profile.id !== useAuth.getState().profile?.id) return
      if (library.all.some((s) => s.publicationId === remove.postId))
        updateLibrary((rows) =>
          rows.map((s) => (s.publicationId === remove.postId ? { ...s, publicationId: undefined } : s)),
        )
      setRemove(undefined)
      refresh()
      toast.success('Custom spot withdrawn. Private copies are unchanged.')
    } catch (e) {
      toast.error(errorMessage(e))
    } finally {
      setBusy('')
    }
  }
  async function copyPost(post: SpotPost) {
    const url = new URL(tracker + '/discover', window.location.origin)
    url.searchParams.set('spot', post.id)
    url.searchParams.set('region', region)
    if (!(await copyText(url.href, 'Copied the public ' + region + ' spot link.'))) show(post.id)
  }
  function privateActions(spot: CustomSpot) {
    const postId = published(spot)
    return (
      <>
        <Button
          size="sm"
          variant="primary"
          onClick={() => {
            if (selected) show()
            edit({ mode: spot.mode, spot: spot.name })
          }}
        >
          <Plus size={14} />
          Log session
        </Button>
        {!activeActivity(spot.mode) && (
          <Button size="sm" asChild>
            <Link to={'/grind-timer?custom=' + encodeURIComponent(spot.id)}>
              <Timer size={14} />
              Timer
            </Link>
          </Button>
        )}
        <Button size="sm" variant="ghost" aria-label={'Edit ' + spot.name} onClick={() => openForm({ edit: spot })}>
          <Pencil size={14} />
          Edit
        </Button>
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <Button variant="ghost" size="icon" aria-label={'More actions for ' + spot.name}>
              <Ellipsis size={18} />
            </Button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content className="gr-context-menu" align="end" sideOffset={4} collisionPadding={10}>
              <DropdownMenu.Item asChild>
                <Link to={tracker + '/user/sessions?mode=' + spot.mode + '&spot=' + encodeURIComponent(spot.name)}>
                  <History size={15} />
                  Session history
                </Link>
              </DropdownMenu.Item>
              {!spot.sourceId &&
                (postId ? (
                  <DropdownMenu.Item onSelect={() => askRemove({ postId, name: spot.name })}>
                    <Trash2 size={15} />
                    Withdraw publication
                  </DropdownMenu.Item>
                ) : (
                  <DropdownMenu.Item
                    onSelect={() => {
                      if (selected) show()
                      setSharing(spot)
                    }}
                  >
                    <Send size={15} />
                    Publish spot
                  </DropdownMenu.Item>
                ))}
              <DropdownMenu.Separator />
              <DropdownMenu.Item
                className="gr-loss"
                onSelect={() => askRemove({ privateId: spot.id, name: spot.name, published: !!postId })}
              >
                <Trash2 size={15} />
                Delete private spot
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      </>
    )
  }
  function publicActions(post: SpotPost) {
    const copy = existing(post)
    return (
      <>
        {copy ? (
          <Button size="sm" asChild>
            <Link to={tracker + '/discover?view=library&spot=' + copy.id}>
              <ImportedLabel />
            </Link>
          </Button>
        ) : (
          <Button size="sm" variant="primary" disabled={library.corrupt} onClick={() => openForm({ from: post })}>
            <Download size={14} />
            Import
          </Button>
        )}
        <Button
          size="sm"
          aria-pressed={post.liked}
          aria-label={(post.liked ? 'Unlike ' : 'Like ') + post.data.name}
          disabled={!!busy}
          onClick={() => like(post)}
        >
          <Heart size={14} fill={post.liked ? 'currentColor' : 'none'} />
          {post.likes}
        </Button>
        <Button
          size="icon"
          aria-label={'Copy public link to ' + post.data.name}
          title="Copy public link"
          variant="ghost"
          onClick={() => copyPost(post)}
        >
          <Copy size={15} />
        </Button>
        {post.mine && profile && (
          <Button
            size="sm"
            variant="danger"
            disabled={!!busy}
            onClick={() => askRemove({ postId: post.id, name: post.data.name })}
          >
            Withdraw
          </Button>
        )}
      </>
    )
  }
  const filters = !!(query || mode || territory)
  const publicDelete = remove && 'postId' in remove
  const sessionStats = active && active.private ? stats.get(active.data.mode + '/' + active.data.name) : undefined
  return (
    <>
      <PageTitle
        title="Discover custom spots"
        description={
          'Browse player-made rotations and life skill routes on ' +
          region +
          '. Import a private copy for your journal.'
        }
        actions={
          <>
            <Button asChild>
              <Link to={tracker + '/best-grind-spots'}>
                <BookOpen size={16} />
                Zone guide
              </Link>
            </Button>
            <Button variant="primary" disabled={library.corrupt} onClick={addSpot}>
              <Plus size={16} />
              Create spot
            </Button>
          </>
        }
      />
      <Nav active="discover" />
      <div className="stack">
        <div className="gr-toolbar">
          <Tabs value={view} onChange={changeView} aria-label="Custom spots" options={sections} />
          <div className="row">
            {local ? (
              <span className="gr-caption">
                <LockKeyhole size={13} /> {library.spots.length} private spots on {region}
              </span>
            ) : (
              <Button size="sm" loading={loading} onClick={refresh}>
                <RefreshCw size={14} />
                Refresh
              </Button>
            )}
          </div>
        </div>
        {library.corrupt && (
          <div className="gr-warning" role="alert">
            Your private library could not be read. Back up your data in Settings before changing saved spots.
          </div>
        )}
        {error && (
          <div className="row gr-warning" role="alert">
            {error}
            <Button onClick={refresh}>Retry</Button>
          </div>
        )}
        {mine && !profile ? (
          <Empty
            className="panel"
            title="Your public spots"
            description="Sign in to share a private spot or withdraw an existing publication."
          >
            <SignIn />
          </Empty>
        ) : (
          <>
            <div className="gr-discover-filters panel">
              <div className="gr-search">
                <Search size={16} />
                <Input
                  aria-label="Find a custom spot"
                  placeholder={local ? 'Search spots, drops or activities…' : 'Search spots, drops or authors…'}
                  type="search"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    setCount(24)
                  }}
                />
              </div>
              <Select
                aria-label="Activity"
                value={mode}
                onChange={(v) => {
                  setMode(v)
                  setCount(24)
                }}
                options={[{ value: '', label: 'All activities' }, ...activityChoices.filter(trackerChoice(mode))]}
              />
              <Select
                aria-label="Territory"
                value={territory}
                onChange={(v) => {
                  setTerritory(v)
                  setCount(24)
                }}
                options={options(territories, 'All territories')}
              />
              <Select
                aria-label="Order spots"
                value={local && sort === 'popular' ? 'recent' : sort}
                onChange={(v) => setSort(v as Sort)}
                options={[
                  ...(!local ? [{ value: 'popular', label: 'Most liked' }] : []),
                  { value: 'recent', label: local ? 'Recently saved' : 'Newest first' },
                  { value: 'name', label: 'Name A–Z' },
                ]}
              />
            </div>
            {loading ? (
              <p role="status" className="gr-caption">
                Loading {region} spots…
              </p>
            ) : (
              <>
                {visible.length > 0 ? (
                  <>
                    <div className="gr-between">
                      <span className="gr-caption">
                        {visible.length} {visible.length === 1 ? 'spot' : 'spots'} ·{' '}
                        {local
                          ? 'Changes to private spots leave earlier sessions and public snapshots unchanged.'
                          : 'Player-supplied values. Check the in-game vendor price before logging.'}
                      </span>
                      {filters && (
                        <Button size="sm" variant="ghost" onClick={clear}>
                          Clear filters
                        </Button>
                      )}
                    </div>
                    <div className="gr-community-grid">
                      {visible.slice(0, count).map((row) => (
                        <SpotCard
                          key={row.post ? row.post.id : row.private.id}
                          row={row}
                          open={() => show(row.post ? row.post.id : row.private.id)}
                        >
                          {row.post ? publicActions(row.post) : privateActions(row.private)}
                        </SpotCard>
                      ))}
                    </div>
                    {count < visible.length && <Button onClick={() => setCount((n) => n + 24)}>Show more spots</Button>}
                  </>
                ) : (
                  !error &&
                  !library.corrupt &&
                  !hidden.length && (
                    <section className="panel gr-discover-empty">
                      <div className="gr-field-note">
                        <Library size={27} />
                        <h2>
                          {filters
                            ? 'No matching spots'
                            : local
                              ? 'Your private library'
                              : mine
                                ? 'No published spots'
                                : 'Start the ' + region + ' collection'}
                        </h2>
                        <p>
                          {filters
                            ? 'Change or clear your filters and try again.'
                            : mine
                              ? 'Open a spot from your library and choose Publish spot from its actions.'
                              : local
                                ? 'Create a rotation or import one from the community. Saved spots appear in your journal.'
                                : 'Create a spot with your rotation, vendor loot and suggested drops. It stays private until you choose to share it.'}
                        </p>
                        <div className="row">
                          {filters ? (
                            <Button onClick={clear}>Clear filters</Button>
                          ) : (
                            <>
                              {!mine && (
                                <Button onClick={addSpot}>
                                  <Plus size={15} />
                                  Create a private spot
                                </Button>
                              )}
                              <Button onClick={() => changeView(local ? 'community' : 'library')}>
                                {local ? 'Browse community' : 'My library'}
                                <ChevronRight size={15} />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    </section>
                  )
                )}
                {!!hidden.length && (
                  <section className="panel gr-padded stack">
                    <h2>Publications outside the recent list</h2>
                    {hidden.map((p) => (
                      <div key={p.id} className="gr-between">
                        <Button variant="ghost" className="gr-text-button" onClick={() => show(p.id)}>
                          {library.spots.find((s) => s.publicationId === p.id)?.name ?? 'Spot ' + p.id} ·{' '}
                          {dateLabel(p.created, true)}
                        </Button>
                        <Button
                          variant="danger"
                          size="sm"
                          disabled={!!busy}
                          onClick={() => askRemove({ postId: p.id })}
                        >
                          Withdraw
                        </Button>
                      </div>
                    ))}
                  </section>
                )}
              </>
            )}
            {!local && (
              <p className="gr-caption">
                Up to 500 recent public {region} snapshots. Popularity uses likes from signed-in players.{' '}
                {board.data?.omitted ? board.data.omitted + ' invalid or duplicate posts omitted.' : ''}
              </p>
            )}
          </>
        )}
      </div>
      {selected && !loading && !direct.loading && (
        <Modal
          open
          onOpenChange={(state) => !state && show()}
          title={active ? 'Spot details' : 'Spot unavailable'}
          className="gr-dialog gr-detail"
        >
          {active ? (
            <div className="stack">
              <DefinitionPreview data={active.data} />
              {active.post ? (
                <p className="gr-caption">
                  Shared by{' '}
                  {active.post.playerHandle ? (
                    <Link className="cc-inline-link" to={playerPath(active.post.playerHandle)}>
                      {active.post.author}
                    </Link>
                  ) : (
                    active.post.author
                  )}{' '}
                  on {dateLabel(active.post.createdAt)} · {region} · Unverified player suggestions
                </p>
              ) : (
                <p className="gr-caption">
                  {active.private.sourceId
                    ? 'Independent private copy'
                    : published(active.private)
                      ? 'Private spot with a public snapshot'
                      : 'Private spot'}{' '}
                  · {region}
                </p>
              )}
              {sessionStats && (
                <div className="gr-compare">
                  <h3>Your recorded results</h3>
                  <p>
                    {sessionStats.count} runs · {timeLabel(sessionStats.seconds)} · {silver(sessionStats.hourly)} silver
                    / hr
                  </p>
                </div>
              )}
              <div className="row">{active.post ? publicActions(active.post) : privateActions(active.private)}</div>
            </div>
          ) : directPost && directPost.region !== region ? (
            <p>
              This spot is on {directPost.region}. Switch your site region from {region} to {directPost.region} to view
              or import it.
            </p>
          ) : direct.error ? (
            <div className="row">
              <p>{direct.error}</p>
              <Button size="sm" onClick={direct.refresh}>
                Retry
              </Button>
            </div>
          ) : (
            <p>
              Check that {region} is the right region. This spot may have been withdrawn or removed from your library.
            </p>
          )}
        </Modal>
      )}
      {request && (
        <SpotForm
          request={request}
          close={() => setRequest(undefined)}
          saved={() => {
            setRequest(undefined)
            changeView('library')
            setSort('recent')
          }}
        />
      )}
      {sharing && (
        <PublishDefinition
          spot={sharing}
          close={() => setSharing(undefined)}
          published={(id) => {
            updateLibrary((rows) => rows.map((s) => (s.id === sharing.id ? { ...s, publicationId: id } : s)))
            refresh()
            setSharing(undefined)
            changeView('mine')
          }}
        />
      )}
      <Modal
        open={!!remove}
        onOpenChange={(v) => !v && !busy && setRemove(undefined)}
        title={publicDelete ? 'Withdraw public spot?' : 'Delete private spot?'}
        description={
          publicDelete
            ? 'Remove ' +
              (remove?.name ?? 'this snapshot') +
              ' and its likes from Discover. Private copies stay intact.'
            : 'Remove ' +
              remove?.name +
              ' from your library. Past sessions and active timers are unchanged.' +
              (remove && 'published' in remove && remove.published
                ? ' Your public snapshot remains visible until withdrawn from My posts.'
                : '')
        }
      >
        <div className="row">
          <Button onClick={() => setRemove(undefined)} disabled={!!busy}>
            Cancel
          </Button>
          <Button variant="danger" onClick={confirmRemoval} loading={!!busy}>
            {publicDelete ? 'Withdraw spot' : 'Delete spot'}
          </Button>
        </div>
      </Modal>
    </>
  )
}
