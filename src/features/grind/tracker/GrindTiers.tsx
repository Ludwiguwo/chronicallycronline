import Nav from '../Nav'
import { useEffect, useState, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Collapsible, ToggleGroup } from 'radix-ui'
import { FaDiscord, FaHeart, FaPlus, FaRegHeart, FaRegStar, FaShareNodes, FaTwitch, FaYoutube } from 'react-icons/fa6'
import { PiCaretDownBold, PiCaretLeftBold, PiCaretRightBold, PiPushPinFill } from 'react-icons/pi'
import { toast } from 'sonner'
import { Input } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import { newId } from '@/features/looks/common'
import { useTierDrafts } from '@/features/looks/tierDrafts'
import { Action, ClassArt, Sheet, Tip } from './controls'
import { PreviewVideo, WatchVideo } from './Video'
import {
  asDraft,
  collection,
  directoryPath,
  isFeature,
  rankNotes,
  sourceOf,
  tierClass,
  tierPath,
  tierPicks,
  tierSource,
  tierAsOf,
  unlisted,
  type FeaturedList,
} from './tierPicks'
import './featured.css'

const noLikes: string[] = []
function Initial({ name }: { name: string }) {
  return (
    <span className="gt-curator" aria-hidden="true" data-author={name}>
      {name.replace(/^\./, '')[0].toUpperCase()}
    </span>
  )
}
export function PickCard({ pick, active, rank }: { pick: FeaturedList; active: boolean; rank?: number }) {
  const category = pick.category ?? 'PvE'
  const location = useLocation()
  return (
    <Link
      className="gt-pick-card"
      data-rank={rank}
      data-kind={category}
      to={(rank ? directoryPath : tierPath) + '/' + pick.slug}
      state={rank ? { directory: location.search } : undefined}
    >
      <span>
        {pick.preview.map((k) => (
          <img key={k} src={tierClass(k).icon} alt="" />
        ))}
      </span>
      <div>
        <h3>
          {isFeature(pick) && <PiPushPinFill />}
          {pick.title}
        </h3>
        <div>
          <Initial name={pick.author} />
          <span>
            {pick.author} · <span>{category} · </span>
            {pick.updated}
          </span>
        </div>
      </div>
      <span>{category}</span>
      <span>
        {active ? <FaHeart color="var(--red)" /> : <FaRegHeart />}
        <span className="gt-sr">Likes</span>
        {pick.likes + Number(active)}
      </span>
      <PiCaretRightBold />
    </Link>
  )
}
function ListIndex({ liked }: { liked: string[] }) {
  const { pathname } = useLocation()
  return (
    <div className="gt-page gt-picks">
      <header>
        <div>
          <h1>Grind Tier Lists</h1>
          <p>How players rank the classes for grinding.</p>
        </div>
        <div className="gt-pick-actions">
          <Action asChild>
            <Link to="/tier-list" state={{ from: tierPath }}>
              Browse all tier lists
            </Link>
          </Action>
          <Action asChild tone="green">
            <Link to="/tier-list/create?category=PvE" state={{ from: tierPath }}>
              <FaPlus />
              Create tier list
            </Link>
          </Action>
        </div>
      </header>
      {pathname.startsWith(tierPath) && <Nav active="tiers" />}
      <section aria-label="Featured rankings">
        <h2>Picked by Garmoth</h2>
        {tierPicks.map((pick) => (
          <PickCard key={pick.slug} pick={pick} active={liked.includes(pick.slug)} />
        ))}
      </section>
      <footer className="gt-curation-source">
        <span>
          <a href={tierSource} target="_blank" rel="noopener noreferrer">
            Garmoth picks
          </a>{' '}
          · {tierAsOf}
        </span>
        <Link to={tierPath + '?view=reports'}>Player lists &amp; session performance</Link>
        <Link to={tierPath + '?view=mine'}>My drafts</Link>
      </footer>
    </div>
  )
}

function Owner({ entry }: { entry: FeaturedList }) {
  const { author, updated, views, links, creator } = entry
  return (
    <section className="gt-list-owner">
      <div>
        <Initial name={author} />
        <div>
          <b>{author}</b>
          {creator && (
            <span>
              <FaRegStar /> Content Creator
            </span>
          )}
          <small>
            Updated {updated} · {views} Views
          </small>
        </div>
      </div>
      <dl>
        <dt>Updated</dt>
        <dd>{updated}</dd>
        <dt>Views</dt>
        <dd>{views}</dd>
      </dl>
      {!!links.length && (
        <div>
          {links.map(([kind, href]) => (
            <Action key={kind} small tone={kind === 'YouTube' ? 'red' : kind === 'Twitch' ? 'purple' : 'blue'} asChild>
              <a href={href} target="_blank" rel="noopener noreferrer">
                {kind === 'Twitch' ? <FaTwitch /> : kind === 'YouTube' ? <FaYoutube /> : <FaDiscord />}
                {kind}
              </a>
            </Action>
          ))}
        </div>
      )}
    </section>
  )
}

function Info({
  title,
  children,
  open,
  onChange,
}: {
  title: string
  children: ReactNode
  open?: boolean
  onChange?: (value: boolean) => void
}) {
  return (
    <Collapsible.Root className="gt-list-info" defaultOpen open={open} onOpenChange={onChange}>
      <h2>
        <Collapsible.Trigger>
          {title}
          <PiCaretDownBold />
        </Collapsible.Trigger>
      </h2>
      <Collapsible.Content>{children}</Collapsible.Content>
    </Collapsible.Root>
  )
}

function focusPlacement(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  el.focus({ preventScroll: true })
  el.scrollIntoView({
    block: 'center',
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
}
function TierDetail({ entry, liked, toggle }: { entry: FeaturedList; liked: boolean; toggle: () => void }) {
  const { slug, title, author, ranks, about, intro } = entry
  const [icons, switchIcons] = useSaved('grind.tierIcons', false)
  const [notesOpen, openNotes] = useState(true)
  const [selected, select] = useState('')
  const [link, setLink] = useState('')
  const [video, play] = useState('')
  const { hash, pathname, state } = useLocation()
  const directory = pathname.startsWith(directoryPath + '/')
  const params =
    directory && typeof state?.directory === 'string' && state.directory.startsWith('?')
      ? new URLSearchParams(state.directory)
      : new URLSearchParams()
  const returnQuery = new URLSearchParams()
  for (const k of ['searchTerm', 'topClass', 'updated', 'category', 'sort'])
    if (params.has(k)) returnQuery.set(k, params.get(k)!.slice(0, 120))
  const back = directory ? directoryPath + (returnQuery.size ? '?' + returnQuery : '') : tierPath
  const { save } = useTierDrafts()
  const navigate = useNavigate()
  const notes = rankNotes(entry)
  const qty = ranks.flatMap((r) => r.ids).length
  const count = entry.likes + Number(liked)
  const url = (directory ? directoryPath : tierPath) + '/' + slug
  function jump(e: MouseEvent<HTMLAnchorElement>, target: string, key: string) {
    if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0) return
    e.preventDefault()
    select(key)
    if (target === 'note') openNotes(true)
    requestAnimationFrame(() => focusPlacement(target + '-' + key))
  }
  useEffect(() => {
    if (!/^#(?:class|note)-\d+_(?:asc|succ|awak)$/.test(hash)) return
    const key = hash.split('-')[1]
    select(key)
    if (hash.startsWith('#note')) openNotes(true)
    const frame = requestAnimationFrame(() => focusPlacement(hash.slice(1)))
    return () => cancelAnimationFrame(frame)
  }, [hash])
  async function share() {
    const href = new URL(url, window.location.origin).href
    if (!(await copyText(href, 'Link copied'))) setLink(href)
  }
  function clone() {
    const id = newId()
    if (save(asDraft(entry), id)) {
      toast.success('Private draft saved.')
      navigate('/tier-list/edit/' + id, { state: { from: directory ? directoryPath : tierPath + '?view=mine' } })
    }
  }
  return (
    <div className="gt-page gt-tier-reading">
      <header>
        <Link to={back}>
          <PiCaretLeftBold />
          All tier lists
        </Link>
        <div>
          <div>
            <h1>{title}</h1>
            {intro && <p>{intro}</p>}
          </div>
          <div className="gt-pick-actions">
            <Tip text="Like this list on your profile. The public count is from the Garmoth snapshot.">
              <Action
                aria-label={(liked ? 'Unlike' : 'Like') + ' (' + count + ')'}
                aria-pressed={liked}
                onClick={toggle}
              >
                {liked ? <FaHeart color="var(--red)" /> : <FaRegHeart color="var(--red)" />}
                {count}
              </Action>
            </Tip>
            <Action onClick={share}>
              <FaShareNodes /> Share
            </Action>
          </div>
        </div>
      </header>
      {!directory && <Nav active="tiers" />}
      <div className="gt-list-layout">
        <Owner entry={entry} />
        <div className="gt-list-tiers">
          <header>
            <p>
              <span data-kind={entry.category}>{entry.category ?? 'PvE'}</span> · {qty} of 58 classes ranked
            </p>
            <ToggleGroup.Root
              type="single"
              aria-label="Class artwork"
              value={icons ? 'icons' : 'portraits'}
              onValueChange={(v) => v && switchIcons(v === 'icons')}
            >
              <ToggleGroup.Item value="portraits">Portraits</ToggleGroup.Item>
              <ToggleGroup.Item value="icons">Icons</ToggleGroup.Item>
            </ToggleGroup.Root>
          </header>
          {ranks.map((r) => (
            <section key={r.heading} style={{ borderLeftColor: r.color }}>
              <h2>
                <i style={{ background: r.color }} />
                {r.heading}
              </h2>
              {r.description && <p>{r.description}</p>}
              <ul>
                {r.ids.map((key) => {
                  const info = tierClass(key)
                  const index = notes.findIndex((n) => n.key === key)
                  const artwork = icons ? (
                    <span className="gt-class-icon">
                      <ClassArt name={info.name} size={72} />
                    </span>
                  ) : (
                    <img src={info.portrait} alt={info.label} />
                  )
                  return (
                    <li key={key} data-selected={key === selected}>
                      {index < 0 ? (
                        <div className="gt-portrait">{artwork}</div>
                      ) : (
                        <Tip
                          text={
                            <span className="gt-tier-tip">
                              <strong>{info.label}</strong>
                              {notes[index].text}
                            </span>
                          }
                        >
                          <a
                            className="gt-portrait"
                            id={'class-' + key}
                            href={'#note-' + key}
                            onClick={(e) => jump(e, 'note', key)}
                            aria-label={'Note ' + (index + 1) + ' for ' + info.label}
                          >
                            {artwork}
                            <b>{index + 1}</b>
                          </a>
                        </Tip>
                      )}
                      <p>
                        {info.name}
                        <br />
                        {info.spec}
                      </p>
                    </li>
                  )
                })}
              </ul>
            </section>
          ))}
        </div>
        <aside>
          {about && (
            <Info title="About this list">
              <p>{about}</p>
            </Info>
          )}
          {entry.video && (
            <Info title="YouTube video">
              <div className="gt-list-video">
                <PreviewVideo id={entry.video} title={title} play={play} />
              </div>
            </Info>
          )}
          {!!notes.length && (
            <Info title="Notes" open={notesOpen} onChange={openNotes}>
              <ul className="gt-list-notes">
                {notes.map(({ key, label, color, text }, index) => {
                  const info = tierClass(key)
                  return (
                    <li key={key} data-selected={key === selected}>
                      <a href={'#class-' + key} id={'note-' + key} onClick={(e) => jump(e, 'class', key)}>
                        <img src={info.icon} alt="" width={40} height={40} loading="lazy" />
                        <div>
                          <b>
                            <span style={{ color }}>{label}</span> #{index + 1} {info.label}
                          </b>
                          <p>{text}</p>
                        </div>
                      </a>
                    </li>
                  )
                })}
              </ul>
            </Info>
          )}
          <Info title="Not ranked">
            <div className="gt-unplaced">
              {unlisted(entry).map((id) => {
                const cls = tierClass(id)
                return (
                  <Tip key={id} text={cls.label}>
                    <img tabIndex={0} src={cls.icon} width={40} height={40} alt={cls.label} />
                  </Tip>
                )
              })}
            </div>
          </Info>
        </aside>
      </div>
      <footer className="gt-curation-source">
        <span>
          Rankings by{' '}
          <a href={sourceOf(entry)} target="_blank" rel="noopener noreferrer">
            {author} on Garmoth
          </a>{' '}
          · {tierAsOf}
          {(about || notes.length > 0) && ' · Summarized by ChronicallyCronline'}
        </span>
        <Action small onClick={clone}>
          Copy to my drafts
        </Action>
      </footer>
      {link && (
        <Sheet title="Share tier list" close={() => setLink('')} initialFocus>
          <Input value={link} aria-label="Tier list link" onFocus={(e) => e.target.select()} readOnly />
        </Sheet>
      )}
      {video && <WatchVideo title={title} id={video} close={() => play('')} />}
    </div>
  )
}
export default function GrindTiers({ slug }: { slug?: string }) {
  const [raw, setLiked] = useSaved('grind.tierLikes', noLikes)
  const liked = Array.isArray(raw) ? raw : noLikes
  const entry = collection.find((p) => p.slug === slug)
  if (!entry) return <ListIndex liked={liked} />
  const active = liked.includes(entry.slug)
  return (
    <TierDetail
      key={entry.slug}
      entry={entry}
      liked={active}
      toggle={() => {
        setLiked(active ? liked.filter((id) => id !== entry.slug) : [...liked, entry.slug])
        toast.success(active ? 'Like removed.' : 'Liked on this profile.')
      }}
    />
  )
}
