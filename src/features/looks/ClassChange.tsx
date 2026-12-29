import { Link } from 'react-router-dom'
import { ArrowUpRight, History } from 'lucide-react'
import { Button } from '@/components/ui'
import { dateLabel } from './common'
import { latestClassChange, noticeLink, slug } from './patchData'

// Only summarize changes explicitly assigned to this class. All-class
// changes remain available on the full timeline.
export function ClassChange({ name, keepEditor = false }: { name: string; keepEditor?: boolean }) {
  const extra = keepEditor ? { target: '_blank', rel: 'noreferrer', title: 'Open patch notes in a new tab' } : {}
  const found = latestClassChange(name)
  if (!found) return null
  const { date, id, change } = found
  const root = '/patch-notes/' + slug(name)
  return (
    <section className="lk-class-change">
      <div className="row lk-between">
        <Link {...extra} to={root}>
          <History size={15} />
          {name} changes
        </Link>
        <Link {...extra} to={root + '?update=' + date}>
          <time dateTime={date}>{dateLabel(date)}</time>
        </Link>
      </div>
      <div className="muted">Latest indexed class update · {change.mode}</div>
      <strong>{change.title}</strong>
      <p>
        {change.detail}{' '}
        {change.values && (
          <b>
            {change.values[0]} → {change.values[1]}
          </b>
        )}
      </p>
      <div className="row">
        <Button size="sm" variant="ghost" asChild>
          <Link {...extra} to={root}>
            All changes
          </Link>
        </Button>
        <Button size="sm" variant="ghost" asChild>
          <a href={noticeLink(id)} rel="noreferrer" target="_blank">
            Pearl Abyss <ArrowUpRight size={14} />
          </a>
        </Button>
      </div>
    </section>
  )
}
