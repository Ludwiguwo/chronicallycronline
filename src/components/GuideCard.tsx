import { Link } from 'react-router-dom'
import { Bookmark, Clock3 } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { guideLink, type GuidePreview } from '@/data/guides'
import { art } from '@/lib/feeds'
import { useSaved } from '@/lib/state'
const empty: string[] = []
export function useBookmarks() {
  return useSaved('guides.bookmarks', empty)
}
export function SaveGuide({ guide, compact = false }: { guide: GuidePreview; compact?: boolean }) {
  const [bookmarks, setBookmarks] = useBookmarks()
  const saved = bookmarks.includes(guide.slug)
  function change() {
    setBookmarks(saved ? bookmarks.filter((g) => g !== guide.slug) : [guide.slug, ...bookmarks])
    toast.success(saved ? 'Removed from saved guides' : 'Guide saved')
  }
  return (
    <button
      type="button"
      className={clsx('save-guide', { saved, compact })}
      aria-label={(saved ? 'Unsave ' : 'Save ') + guide.title}
      aria-pressed={saved}
      title={saved ? 'Remove bookmark' : 'Save guide'}
      onClick={change}
    >
      <Bookmark size={compact ? 16 : 17} fill={saved ? 'currentColor' : 'none'} />
      {!compact && (saved ? 'Saved' : 'Save')}
    </button>
  )
}
export function GuideCard({ guide }: { guide: GuidePreview }) {
  return (
    <article className="guide-card">
      <Link to={guideLink(guide.slug)} className="guide-card-link">
        <div className="guide-cover">
          <img loading="lazy" src={art(guide.art)} alt="" />
        </div>
        <div className="guide-card-info">
          <h3>{guide.title}</h3>
          <div className="guide-card-meta">
            <span>{guide.topic}</span>
            <i />
            <span>
              <Clock3 size={13} />
              {guide.minutes} min read
            </span>
          </div>
          {guide.author && (
            <div className="gl-byline">
              By {guide.author} · {guide.region}
            </div>
          )}
        </div>
      </Link>
      <SaveGuide guide={guide} compact />
    </article>
  )
}
