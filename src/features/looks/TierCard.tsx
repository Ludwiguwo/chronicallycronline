import { Link } from 'react-router-dom'
import { ChevronRight, Heart } from 'lucide-react'
import { classImage } from '@/lib/classes'
import { AuthorLink, Favorite, type useBookmarks } from './Community'
import { dateLabel } from './common'
import { postPath, tierKind, type Entry } from './communityModel'
import { classOf, ranked, roster, tierTitle, type TierList } from './tierModel'

export function ListCard({
  list,
  to,
  subtitle,
  actions,
  likes,
  index,
  from,
}: {
  list: TierList
  to: string
  subtitle: React.ReactNode
  actions?: React.ReactNode
  likes?: number
  index: number
  from?: string
}) {
  const placed = ranked(list)
  return (
    <div className="panel lk-list-card">
      <div className="lk-list-open">
        <b className="lk-gold">{index + 1}</b>
        <div className="lk-portraits">
          {(placed.length ? placed : roster(list)).slice(0, 3).map((id) => (
            <img key={id} src={classImage(classOf(id))} alt="" className="lk-avatar" />
          ))}
        </div>
        <div className="lk-list-name">
          <h3>
            <Link to={to} state={{ from }}>
              {tierTitle(list)}
            </Link>
          </h3>
          <div className="muted">
            {subtitle} · {placed.length} ranked{list.grindSpot && ' · ' + list.grindSpot}
          </div>
        </div>
        <span className="lk-mini">{list.category}</span>
        {likes !== undefined && (
          <span className="lk-hearts">
            <Heart aria-hidden size={16} />
            <span className="sr-only">Likes </span>
            {likes}
          </span>
        )}
        <ChevronRight className="muted" size={18} />
      </div>
      {actions && <div className="row">{actions}</div>}
    </div>
  )
}

export function PublicTierCard({
  entry,
  index,
  from,
  bookmarks,
}: {
  entry: Entry<TierList>
  index: number
  from: string
  bookmarks: Pick<ReturnType<typeof useBookmarks>, 'marks' | 'toggle'>
}) {
  const key = 'tier-' + entry.id
  return (
    <ListCard
      list={entry.data}
      to={postPath(tierKind, entry.id)}
      from={from}
      actions={
        <Favorite
          icon
          active={bookmarks.marks.has(key)}
          toggle={() => bookmarks.toggle(key)}
          title={tierTitle(entry.data)}
        />
      }
      subtitle={
        <>
          <AuthorLink kind={tierKind} entry={entry} /> · {entry.region} · {dateLabel(entry.createdAt)}
        </>
      }
      likes={entry.likes}
      index={index}
    />
  )
}
