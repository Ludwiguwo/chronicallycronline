import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Collapsible } from 'radix-ui'
import { toast } from 'sonner'
import {
  ArrowUpRight,
  ChevronDown,
  Copy,
  ExternalLink,
  Globe2,
  Link2Off,
  RefreshCw,
  Share2,
  Shuffle,
  Users,
} from 'lucide-react'
import { Auth } from '@/components/Auth'
import { Button, Check, Empty, ItemIcon, Modal, Select } from '@/components/ui'
import { api, errorMessage, json } from '@/lib/api'
import { syncAccount, useAuth, useProfile, useSaved } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import { playerPath } from '@/lib/player'
import { Workbench } from '../Workbench'
import { itemById } from './items'
import { ledger, journalKeys } from './ledger'
import type { Ledger } from './ledger'
import { JournalStats, ItemChecks } from './JournalStats'
import { shareLimit, workshopPath } from './journal'
import { LabStatus, PricesButton, qty } from './Controls'
import { useLab, type Lab } from './useLab'
import { Bench } from './Bench'
import type { CommunityCard, Directory, PublicPage, Publication } from './publication'

export const sharedPath = (id: string) => workshopPath + '/shared/' + id
const ownerPath = '/api/account/workshop'
type PageResult = { publication: Publication | null }
const link = (id: string) => location.origin + sharedPath(id)
function ShareDialog({
  user,
  list,
  close,
  changed,
}: {
  user: string
  list: Ledger[]
  close: () => void
  changed: () => void
}) {
  const [revision, retry] = useState(0)
  const [publication, set] = useState<Publication | null>()
  const [ids, select] = useState<string[]>([]),
    [listed, show] = useState(false),
    [clips, include] = useState(false)
  const [pending, busy] = useState(false),
    [error, fail] = useState('')
  const [action, confirm] = useState('')
  const profile = useProfile()
  function apply(data: PageResult) {
    const p = data.publication
    set(p)
    select(p?.ids ?? [])
    show(!!p?.listed)
    include(!!p?.clips)
  }
  useEffect(() => {
    let live = true
    fail('')
    set(undefined)
    api<PageResult>(ownerPath)
      .then((r) => {
        if (live) apply(r)
      })
      .catch((e) => {
        if (live) fail(errorMessage(e))
      })
    return () => {
      live = false
    }
  }, [user, revision])
  async function commit(what: string) {
    busy(true)
    fail('')
    try {
      const revoke = what === 'revoke'
      if (!revoke) await syncAccount()
      if (useAuth.getState().profile?.id !== user) return
      const request = { userId: user, revision: publication?.revision ?? null }
      const result = await json<PageResult>(
        ownerPath,
        revoke ? request : { ...request, ids, listed, clips, rotate: what === 'rotate' },
        revoke ? 'DELETE' : 'PUT',
      )
      if (useAuth.getState().profile?.id !== user) return
      apply(result)
      changed()
      toast.success(revoke ? 'Page unpublished' : what === 'rotate' ? 'Old link revoked' : 'Workshop page saved')
    } catch (e) {
      fail(errorMessage(e))
    } finally {
      busy(false)
      confirm('')
    }
  }
  const picked = list.filter((r) => ids.includes(r.id))
  const levels = picked.reduce((n, r) => n + r.totals.levels, 0)
  const selectedClips = picked.flatMap((r) => r.rows).filter((r) => !!r.result.clip).length
  return (
    <Modal
      open
      onOpenChange={() => {
        if (!pending) close()
      }}
      className="lab-detail-modal"
      title="Share Workshop"
    >
      <div className="stack">
        {error && (
          <div className="lab-warning" role="alert">
            {error}{' '}
            <Button size="sm" onClick={() => retry(revision + 1)}>
              Reload
            </Button>
          </div>
        )}
        {publication === undefined ? (
          !error && <p role="status">Checking your page…</p>
        ) : (
          <>
            {publication && (
              <div className="lab-context">
                <span>{publication.listed ? 'Listed in Community' : 'Anyone with the link'}</span>
                <div className="row">
                  <Button size="sm" onClick={() => copyText(link(publication.id), 'Workshop link copied')}>
                    <Copy size={14} />
                    Copy link
                  </Button>
                  <Button size="sm" asChild>
                    <Link to={sharedPath(publication.id)}>
                      Open
                      <ArrowUpRight size={14} />
                    </Link>
                  </Button>
                </div>
              </div>
            )}
            <p className="enh-hint">
              Only the items you choose appear on your page. Updates sync automatically, including later attempts on
              those items. Archiving keeps an item shared. Removing it also removes its public results.
            </p>
            {list.length ? (
              <ItemChecks list={list} ids={ids} set={select} limit={shareLimit} />
            ) : (
              <p className="enh-hint">Add your first item on the bench before publishing a Workshop.</p>
            )}
            <Check label="List in Community and on my public player profile" checked={listed} onChange={show} />
            <Check
              label="Include video clips, including future clips on selected items"
              checked={clips}
              onChange={include}
            />
            <div className="ws-preview">
              <strong>
                <Globe2 size={15} /> Public preview · {profile?.name}
              </strong>
              <p>
                {picked.length} {picked.length === 1 ? 'item' : 'items'} · {levels} recorded{' '}
                {levels === 1 ? 'level' : 'levels'} · {clips ? selectedClips : 0}{' '}
                {clips && selectedClips === 1 ? 'clip' : 'clips'}
              </p>
              <div className="ws-preview-items">
                {picked.map((r) => (
                  <span key={r.id}>
                    <ItemIcon id={r.item.icon} size={22} />
                    {r.item.name} · {r.log.start} · {qty(r.totals.attempts)} taps
                  </span>
                ))}
              </div>
              <small>
                {listed ? 'Everyone can find this page.' : 'Anyone with the URL can view this page.'} Visitors see the
                visible grades, recommendations, stacks and outcomes. Your prices and inventory stay private.
              </small>
            </div>
            <div className="row">
              <Button
                variant="primary"
                loading={pending}
                disabled={pending || !!action || !picked.length || picked.length !== ids.length}
                onClick={() => commit('save')}
              >
                <Share2 size={15} />
                {publication ? 'Update page' : 'Publish page'}
              </Button>
              {publication && (
                <>
                  <Button size="sm" disabled={pending} onClick={() => confirm('rotate')}>
                    <RefreshCw size={14} />
                    Replace link
                  </Button>
                  <Button size="sm" disabled={pending} onClick={() => confirm('revoke')}>
                    <Link2Off size={14} />
                    Unpublish
                  </Button>
                </>
              )}
            </div>
            {action && (
              <div className="stack">
                <p>
                  {action === 'rotate'
                    ? 'Disable the old link and publish the current selection at a new URL?'
                    : 'Disable the public URL and remove this page from Community? Your journal will stay intact.'}
                </p>
                <div className="row">
                  <Button
                    variant="danger"
                    disabled={pending || (action === 'rotate' && (!picked.length || picked.length !== ids.length))}
                    onClick={() => commit(action)}
                  >
                    Confirm {action === 'rotate' ? 'new link' : 'unpublish'}
                  </Button>
                  <Button disabled={pending} onClick={() => confirm('')}>
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  )
}
export function ShareControl({ list, changed }: { list: Ledger[]; changed: () => void }) {
  const profile = useProfile()
  const [open, show] = useState(false)
  return (
    <>
      <Button onClick={() => show(true)}>
        <Share2 size={16} />
        Share
      </Button>
      {open &&
        (profile ? (
          <ShareDialog key={profile.id} user={profile.id} list={list} close={() => show(false)} changed={changed} />
        ) : (
          <Auth open onOpenChange={show} />
        ))}
    </>
  )
}

const randomSeed = () => 1 + Math.floor(Math.random() * 2147483645)
function DirectoryList() {
  const [seed, shuffle] = useState(randomSeed),
    [order, sort] = useState('random')
  const [data, set] = useState<Directory>(),
    [error, fail] = useState(''),
    [next, load] = useState(0),
    [busy, wait] = useState(true)
  const [rev, retry] = useState(0)
  useEffect(() => {
    let live = true
    wait(true)
    fail('')
    api<Directory>(
      '/api/workshops?' +
        new URLSearchParams({ seed: String(seed), limit: next ? '20' : '5', offset: String(next), order }),
    )
      .then((r) => {
        if (!live) return
        set((prev) => ({
          count: r.count,
          cards: next ? [...new Map([...(prev?.cards ?? []), ...r.cards].map((c) => [c.id, c])).values()] : r.cards,
        }))
      })
      .catch((e) => {
        if (live) fail(errorMessage(e))
      })
      .finally(() => {
        if (live) wait(false)
      })
    return () => {
      live = false
    }
  }, [order, next, seed, rev])
  function filter(v: string) {
    load(0)
    set(undefined)
    sort(v)
    shuffle(randomSeed())
  }
  return (
    <div className="stack">
      <div className="enh-section-head">
        <small className="enh-hint">
          {data ? data.count + ' public ' + (data.count === 1 ? 'page' : 'pages') : 'Player workshops'}
        </small>
        <div className="row">
          <Select
            aria-label="Community order"
            value={order}
            options={[
              { value: 'random', label: 'Random' },
              { value: 'asc', label: 'Name A–Z' },
              { value: 'desc', label: 'Name Z–A' },
            ]}
            onChange={filter}
          />
          {order === 'random' && (
            <Button size="icon" aria-label="Shuffle workshops" onClick={() => filter('random')}>
              <Shuffle size={16} />
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="lab-warning">
          {error}{' '}
          <Button size="sm" onClick={() => retry(rev + 1)}>
            Retry
          </Button>
        </p>
      )}
      {data?.count === 0 && (
        <p className="enh-hint">No players have listed a Workshop yet. You can publish yours from Share.</p>
      )}
      <div className="ws-directory">
        {data?.cards.map((c) => (
          <Player key={c.id} card={c} />
        ))}
      </div>
      {busy ? (
        <p role="status">Loading workshops…</p>
      ) : (
        data &&
        data.cards.length < data.count && (
          <Button onClick={() => load(data.cards.length)}>
            Show {Math.min(20, data.count - data.cards.length)} more
          </Button>
        )
      )}
    </div>
  )
}
function Player({ card: c }: { card: CommunityCard }) {
  return (
    <Link className="ws-player" to={sharedPath(c.id)}>
      <div>
        <b>{c.name}</b>
        <strong>{c.luck}</strong>
      </div>
      <div className="ws-icons">
        {c.items.map((id, i) => (
          <ItemIcon key={i} name={itemById(id)?.name} id={itemById(id)?.icon ?? 0} size={30} />
        ))}
      </div>
      <small>
        {c.count} {c.count === 1 ? 'item' : 'items'} · {c.levels} {c.levels === 1 ? 'level' : 'levels'} ·{' '}
        {qty(c.attempts)} {c.attempts === 1 ? 'tap' : 'taps'}
      </small>
    </Link>
  )
}
export function Community({ revision }: { revision: number }) {
  const [open, show] = useSaved('enhance.lab.community', true)
  return (
    <Collapsible.Root open={open} onOpenChange={show} className="panel enh-section ws-community">
      <Collapsible.Trigger asChild>
        <Button variant="ghost">
          <Users size={17} />
          Community workshops
          <ChevronDown size={16} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content>
        <DirectoryList key={revision} />
      </Collapsible.Content>
    </Collapsible.Root>
  )
}

function Viewer({ doc }: { doc: PublicPage }) {
  const lab = useLab(journalKeys(doc.entries.map((e) => itemById(e.item)!)))
  const ctx = useMemo(
    () => ({ ...lab.ctx, options: { ...lab.options, ...doc.bonuses }, edits: doc.edits }),
    [lab.ctx, doc],
  )
  const growth = { ...lab.growth, pity: doc.growth.pity }
  const scopedLab: Lab = { ...lab, ctx, growth, options: ctx.options, edits: doc.edits }
  const list = useMemo(() => doc.entries.map((e) => ledger(e, ctx, growth)), [doc, ctx, lab.growth])
  return (
    <>
      <Workbench tab="workshop" title={doc.name + '’s Workshop'} description="Public results · read only">
        <Button asChild variant="primary">
          <Link to={workshopPath}>Start your own Workshop</Link>
        </Button>
        <PricesButton lab={lab} />
      </Workbench>
      <div className="lab-context">
        <span>
          Costs use your prices and the shared recommendations.{' '}
          {doc.handle && (
            <Link className="enh-source" to={playerPath(doc.handle)}>
              Player profile <ExternalLink size={14} />
            </Link>
          )}
        </span>
        <LabStatus lab={lab} />
      </div>
      <JournalStats list={list} />
      {list.map((r) => (
        <Bench key={r.id} record={r} lab={scopedLab} />
      ))}
    </>
  )
}
export function SharedWorkshop({ id }: { id?: string }) {
  const [doc, load] = useState<PublicPage>(),
    [error, fail] = useState(''),
    [rev, retry] = useState(0)
  useEffect(() => {
    let live = true
    fail('')
    load(undefined)
    api<PublicPage>('/api/workshops/' + encodeURIComponent(id ?? 'missing'))
      .then((r) => {
        if (live) load(r)
      })
      .catch((e) => {
        if (live) fail(errorMessage(e))
      })
    return () => {
      live = false
    }
  }, [id, rev])
  if (error)
    return (
      <Empty title="Workshop unavailable" description={error}>
        <Button onClick={() => retry(rev + 1)}>Retry</Button>
        <Button asChild>
          <Link to={workshopPath}>My Workshop</Link>
        </Button>
      </Empty>
    )
  if (!doc || doc.id !== id) return <p role="status">Loading Workshop…</p>
  return <Viewer doc={doc} />
}
