import { useNavigationLanguage } from '@/lib/navigation'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import useEmblaCarousel from 'embla-carousel-react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Settings2,
  CalendarDays,
  Play,
  ArrowDown,
  ArrowUp,
  RotateCcw,
} from 'lucide-react'
import {
  GiScales,
  GiCrossedSwords,
  GiVisoredHelm,
  GiAnvilImpact,
  GiCrystalCluster,
  GiScrollQuill,
} from 'react-icons/gi'
import { toast } from 'sonner'
import { featuredGuides, guides, guideLink } from '@/data/guides'
import { groups, defaultShortcuts, pageFor, isArchivedTool, standaloneCosts, upgradePath } from '@/data/tools'
import { coupons, validCode } from '@/data/coupons'
import { art, useFeed, byEventDate } from '@/lib/feeds'
import { useNow } from '@/lib/time'
import { useSaved } from '@/lib/state'
import { shortDate } from '@/lib/format'
import { BossSummary } from '@/components/BossSummary'
import { CouponPreview, useClaimed } from '@/components/Coupon'
import { FeedImage } from '@/components/FeedImage'
import { GuideCard } from '@/components/GuideCard'
import { Button, Modal, Check as Checkbox, Empty } from '@/components/ui'
import '@/styles/home.css'

function Highlights() {
  const { t: labelFor } = useNavigationLanguage()
  const [ref, carousel] = useEmblaCarousel({ loop: true, duration: 25, watchDrag: true })
  const [index, select] = useState(0)
  useEffect(() => {
    if (!carousel) return
    const update = () => select(carousel.selectedScrollSnap())
    carousel.on('select', update)
    return () => {
      carousel.off('select', update)
    }
  }, [carousel])
  return (
    <section
      className="spotlight"
      aria-label="Featured guides"
      aria-roledescription="carousel"
      onKeyDown={(e) => {
        if (e.key === 'ArrowRight') carousel?.scrollNext()
        if (e.key === 'ArrowLeft') carousel?.scrollPrev()
      }}
    >
      <div ref={ref} className="spotlight-window">
        <div className="spotlight-track">
          {featuredGuides.map((g, i) => (
            <div
              className={'spotlight-slide slide-' + g.art}
              key={g.slug}
              aria-hidden={i !== index}
              aria-label={i + 1 + ' of ' + featuredGuides.length}
              role="group"
            >
              <img className="spotlight-cover" fetchPriority={i === 0 ? 'high' : 'low'} alt="" src={art(g.art)} />
              <div className="spotlight-caption">
                <h2>
                  <Link to={guideLink(g.slug)} tabIndex={i === index ? 0 : -1}>
                    {g.title}
                  </Link>
                </h2>
                <p>{g.summary}</p>
                <Link className="spotlight-cta" to={guideLink(g.slug)} tabIndex={i === index ? 0 : -1}>
                  {labelFor('Read guide')}
                  <ArrowRight size={16} />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="spotlight-badge">
        <BookOpen size={15} />
        {labelFor('Featured guide')}
      </div>
      <div className="spotlight-nav">
        <div className="spotlight-dots">
          {featuredGuides.map((g, i) => (
            <button
              type="button"
              aria-label={'Show ' + g.title}
              key={g.slug}
              aria-current={index === i ? 'true' : undefined}
              onClick={() => carousel?.scrollTo(i)}
            >
              <span />
            </button>
          ))}
        </div>
        <button
          type="button"
          className="spotlight-arrow"
          aria-label="Previous guide"
          onClick={() => carousel?.scrollPrev()}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          type="button"
          className="spotlight-arrow"
          aria-label="Next guide"
          onClick={() => carousel?.scrollNext()}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </section>
  )
}
function More({ to, label = 'View all' }: { to: string; label?: string }) {
  const { t: labelFor } = useNavigationLanguage()
  return (
    <Link to={to} className="cc-more-link">
      {labelFor(label)}
      <ChevronRight size={16} />
    </Link>
  )
}
const showcaseIcons = [GiScales, GiCrossedSwords, GiVisoredHelm, GiAnvilImpact, GiCrystalCluster, GiScrollQuill]
const shortcutLabels: Record<string, string> = {
  '/enhancing-simulator': 'Enhancing',
  '/caphras-calculator': 'Caphras Calc.',
  '/checklist': 'Daily Checklist',
}
function QuickTools() {
  const { t: labelFor } = useNavigationLanguage()
  const [saved, save] = useSaved('home.shortcuts', defaultShortcuts)
  const paths = new Set(saved.map((path) => (path === standaloneCosts ? upgradePath : path)))
  const active = [...paths].filter((path) => pageFor(path) && !isArchivedTool(path)).slice(0, 6)
  const visible = active.length ? active : defaultShortcuts
  const [draft, setDraft] = useState<string[] | null>(null)
  function shift(index: number, offset: number) {
    if (!draft) return
    const next = [...draft]
    next.splice(index + offset, 0, ...next.splice(index, 1))
    setDraft(next)
  }
  return (
    <section className="quick-section">
      <div className="home-section-head">
        <h2>{labelFor('Quick Tools')}</h2>
        <div className="row">
          <button type="button" className="cc-more-link" onClick={() => setDraft(visible)}>
            <Settings2 size={15} />
            {labelFor('Customize')}
          </button>
          <span className="quick-divider" />
          <More to="/tools" label="All tools" />
        </div>
      </div>
      <div className="quick-grid">
        {visible.map((path) => {
          const t = pageFor(path)!
          const Icon = showcaseIcons[defaultShortcuts.indexOf(path)] ?? t.icon
          return (
            <Link key={path} to={path} className="quick-tool" title={t.detail}>
              <Icon aria-hidden className="quick-icon" size={32} />
              <span>{labelFor(shortcutLabels[path] ?? t.name)}</span>
            </Link>
          )
        })}
      </div>
      <Modal
        open={draft !== null}
        onOpenChange={(v) => !v && setDraft(null)}
        title={labelFor('Customize quick tools')}
        description="Choose up to six tools. Use the arrows to change their order."
        className="shortcuts-editor"
      >
        {draft && (
          <>
            <div className="quick-order">
              {draft.map((p, i) => {
                const t = pageFor(p)!
                return (
                  <div key={p}>
                    <t.icon size={16} />
                    <span>{labelFor(t.name)}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === 0}
                      aria-label={'Move ' + t.name + ' up'}
                      onClick={() => shift(i, -1)}
                    >
                      <ArrowUp size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={i === draft.length - 1}
                      aria-label={'Move ' + t.name + ' down'}
                      onClick={() => shift(i, 1)}
                    >
                      <ArrowDown size={15} />
                    </Button>
                  </div>
                )
              })}
            </div>
            <div className="quick-choices">
              {groups.map((g) => (
                <div key={g.name}>
                  <h3>{labelFor(g.name)}</h3>
                  {g.tools.map((t) => (
                    <Checkbox
                      key={t.path}
                      label={labelFor(t.name)}
                      checked={draft.includes(t.path)}
                      disabled={!draft.includes(t.path) && draft.length >= 6}
                      onChange={(v) => setDraft(v ? [...draft, t.path] : draft.filter((s) => s !== t.path))}
                    />
                  ))}
                </div>
              ))}
            </div>
            <div className="quick-modal-foot">
              <Button variant="ghost" onClick={() => setDraft(defaultShortcuts)}>
                <RotateCcw size={14} />
                {labelFor('Reset')}
              </Button>
              <Button
                variant="primary"
                disabled={!draft.length}
                onClick={() => {
                  save(draft)
                  setDraft(null)
                  toast.success('Quick tools saved')
                }}
              >
                <Check size={16} />
                {labelFor('Save changes')}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </section>
  )
}
function Codes() {
  const { t: labelFor } = useNavigationLanguage()
  const [claimed] = useClaimed()
  const now = useNow(60_000)
  const available = coupons.filter((c) => validCode(c, now) && !claimed.includes(c.code))
  return (
    <section>
      <div className="home-section-head">
        <h2>
          {labelFor('Coupon Codes')} <span className="home-total">{available.length}</span>
        </h2>
        <More to="/coupons" />
      </div>
      <div className="panel home-codes">
        {available.length ? (
          available.slice(0, 3).map((c) => <CouponPreview key={c.code} coupon={c} />)
        ) : (
          <Empty title="All caught up" description="Check the coupon archive for previously claimed codes.">
            <More to="/coupons" label="Open coupons" />
          </Empty>
        )}
      </div>
    </section>
  )
}
function Updates({ type }: { type: 'news' | 'events' | 'videos' }) {
  const { t: labelFor } = useNavigationLanguage()
  const { feed, failed, reload } = useFeed(type)
  const now = useNow(60_000)
  const items = (type === 'events' ? byEventDate(feed?.items ?? [], now) : (feed?.items ?? [])).slice(
    0,
    type === 'videos' ? 4 : type === 'news' ? 5 : 4,
  )
  return (
    <section className={'home-updates update-' + type}>
      <div className="home-section-head">
        <h2>{labelFor(type === 'videos' ? 'Latest Videos' : type === 'events' ? 'Active Events' : 'Latest News')}</h2>
        <More to={'/' + type} />
      </div>
      {failed && !feed ? (
        <Empty title="Feed unavailable">
          <Button onClick={reload}>Try again</Button>
        </Empty>
      ) : !feed ? (
        <div className="cc-loading">
          <span />
          <span />
        </div>
      ) : items.length === 0 ? (
        <Empty title="No current entries" description="Check back when the next update is published." />
      ) : (
        <div className="update-body">
          {items.map((item, i) =>
            type === 'videos' ? (
              <Link
                className="home-video"
                to={'/videos?watch=' + new URL(item.url).searchParams.get('v')}
                key={item.url}
              >
                <div>
                  <FeedImage item={item} index={i} />
                  <span>
                    <Play size={16} fill="currentColor" />
                  </span>
                </div>
                <h3>{item.title}</h3>
              </Link>
            ) : (
              <a key={item.url} href={item.url} target="_blank" rel="noreferrer" className="update-line">
                <FeedImage item={item} index={i} />
                <span>
                  <strong>{item.title}</strong>
                  <small>
                    {type === 'events' ? (
                      <>
                        <CalendarDays size={13} />
                        {item.end
                          ? (item.approximate ? 'Around ' : 'Ends ') + shortDate(item.end, true)
                          : 'See event details'}
                      </>
                    ) : (
                      <>
                        {item.category}
                        <i />
                        {shortDate(item.date, true)}
                      </>
                    )}
                  </small>
                </span>
                <ArrowUpRight size={16} />
              </a>
            ),
          )}
        </div>
      )}
      {feed?.stale && <small className="muted">Saved {shortDate(feed.asOf, true)} · Pearl Abyss NA/EU</small>}
    </section>
  )
}
export default function Home() {
  const { t: labelFor } = useNavigationLanguage()
  return (
    <div className="cc-home">
      <h1 className="sr-only">ChronicallyCronline, Black Desert Online tools and guides</h1>
      <div className="home-columns home-lead">
        <Highlights />
        <BossSummary />
      </div>
      <QuickTools />
      <div className="home-columns">
        <section>
          <div className="home-section-head">
            <h2>{labelFor('Latest Guides')}</h2>
            <More to="/guides" />
          </div>
          <div className="home-guides">
            {[guides[1], guides[2], guides[4]].map((g) => (
              <GuideCard guide={g} key={g.slug} />
            ))}
          </div>
        </section>
        <Codes />
      </div>
      <div className="home-columns home-feeds">
        <Updates type="events" />
        <Updates type="news" />
      </div>
      <Updates type="videos" />
    </div>
  )
}
