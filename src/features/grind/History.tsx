import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DropdownMenu } from 'radix-ui'
import { ChevronLeft, ChevronRight, Copy, Ellipsis, Eye, ImageDown, Pencil, Trash2, Trophy } from 'lucide-react'
import { Button, ItemIcon, Modal } from '@/components/ui'
import { silver } from '@/lib/format'
import { Amount, Portrait, dateLabel, percent, tracker } from './common'
import { timeLabel } from './insights'
import { activities, activeActivity, channels, itemProceeds, payoutPercent, totals, type Session } from './session'
import { useGrind } from './state'
import CardReview from './CardReview'

export function SessionDetails({ session, close }: { session: Session; close: () => void }) {
  const { edit, publish } = useGrind()
  const [review, setReview] = useState(false)
  const t = totals(session)
  const life = session.mode === 'life'
  const values = [
    ['Duration', timeLabel(session.seconds, true)],
    [life ? 'Life skill' : 'Level', life ? session.skill : session.level],
    [
      life ? 'Mastery' : 'Sheet AP / DP',
      life ? session.mastery || '—' : (session.ap || '—') + ' / ' + (session.dp || '—'),
    ],
    [life ? 'Energy' : 'Monsters defeated', silver(life ? session.energy : session.kills)],
    ...(!life
      ? [
          ['EXP gained', percent(session.exp, 5)],
          ['EXP bonus', percent(session.expBonus)],
          ['Loot scroll', session.scroll ? 'Level ' + session.scroll : 'Off'],
        ]
      : []),
    ['Drop rate bonus', percent(session.dropRate)],
    ['Agris points', silver(session.agris)],
  ]
  return (
    <Modal
      open
      onOpenChange={(state) => !state && close()}
      className="gr-dialog gr-detail"
      title={session.spot}
      description={activities[session.mode] + ' · ' + session.region + ' · ' + dateLabel(session.date, true)}
    >
      <div className="stack">
        <div className="row">
          <Portrait name={session.className} size={38} />
          <b>{session.character || 'Unnamed character'}</b>
          <span className="muted">{[session.className, session.spec].filter(Boolean).join(' · ')}</span>
        </div>
        <dl className="gr-stat-grid">
          {values.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <div className="table-scroll">
          <table className="data-table gr-table">
            <thead>
              <tr>
                <th>Loot</th>
                <th>Quantity</th>
                <th>Unit price</th>
                <th>Net silver</th>
              </tr>
            </thead>
            <tbody>
              {session.trash > 0 && (
                <tr>
                  <td>Vendor loot</td>
                  <td>{silver(session.trash)}</td>
                  <td>{silver(session.price)}</td>
                  <td>{silver(t.trashSilver)}</td>
                </tr>
              )}
              {session.loot.map((l, i) => (
                <tr key={i}>
                  <td>
                    <span className="row">
                      <ItemIcon id={l.id} size={26} />
                      {l.item}
                    </span>
                    <small>
                      {channels[l.channel]}
                      {l.channel === 'market' && l.pass ? ' · Trade pass' : ''}
                      {l.quote
                        ? ' · ' + l.quote.region + ' · ' + l.quote.source + ' · ' + dateLabel(l.quote.asOf)
                        : l.price
                          ? ' · Manual price'
                          : ' · Unpriced'}
                    </small>
                  </td>
                  <td>{silver(l.quantity)}</td>
                  <td>{silver(l.price)}</td>
                  <td>
                    <Amount n={itemProceeds(l, session.tax)} compact={false} />
                  </td>
                </tr>
              ))}
              {!!session.silver && (
                <tr>
                  <td colSpan={3}>Other silver</td>
                  <td>{silver(session.silver)}</td>
                </tr>
              )}
              {!!session.costs && (
                <tr>
                  <td colSpan={3}>Extra costs</td>
                  <td>
                    <Amount n={-session.costs} compact={false} />
                  </td>
                </tr>
              )}
              <tr>
                <td colSpan={3}>
                  <b>Net silver</b>
                </td>
                <td>
                  <Amount n={t.net} highlight compact={false} />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="gr-caption">
          {silver(t.hourly)} silver / hr · {percent(payoutPercent(session.tax), 4)} market payout · {silver(t.fees)}{' '}
          fees · {silver(t.costs)} costs
        </p>
        {!!t.unpriced && (
          <p className="gr-warning">
            {t.unpriced} unpriced {t.unpriced === 1 ? 'entry' : 'entries'} counted as zero.
          </p>
        )}
        {session.notes && <p className="gr-notes">{session.notes}</p>}
        <div className="row">
          <Button
            variant="primary"
            onClick={() => {
              close()
              edit({ session })
            }}
          >
            <Pencil size={14} />
            Edit session
          </Button>
          <Button
            onClick={() => {
              close()
              edit({ session, duplicate: true })
            }}
          >
            <Copy size={14} />
            Duplicate
          </Button>
          <Button onClick={() => setReview(true)}>
            <ImageDown size={14} />
            PNG receipt
          </Button>
          {!activeActivity(session.mode) && (
            <Button
              variant="ghost"
              onClick={() => {
                close()
                publish(session)
              }}
            >
              <Trophy size={14} />
              Share with league
            </Button>
          )}
        </div>
      </div>
      {review && <CardReview source={{ session }} close={() => setReview(false)} />}
    </Modal>
  )
}

function RunMenu({ session, view, receipt }: { session: Session; view: () => void; receipt: () => void }) {
  const { edit, publish, remove } = useGrind()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button variant="ghost" size="icon" aria-label={'Actions for ' + session.spot}>
          <Ellipsis size={18} />
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="gr-context-menu" sideOffset={4} align="end" collisionPadding={8}>
          <DropdownMenu.Item onSelect={view}>
            <Eye size={15} />
            View details
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => edit({ session })}>
            <Pencil size={15} />
            Edit session
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={() => edit({ session, duplicate: true })}>
            <Copy size={15} />
            Duplicate
          </DropdownMenu.Item>
          <DropdownMenu.Item onSelect={receipt}>
            <ImageDown size={15} />
            PNG receipt
          </DropdownMenu.Item>
          {!activeActivity(session.mode) && (
            <DropdownMenu.Item onSelect={() => publish(session)}>
              <Trophy size={15} />
              Share with league
            </DropdownMenu.Item>
          )}
          <DropdownMenu.Separator />
          <DropdownMenu.Item className="gr-loss" onSelect={() => remove(session)}>
            <Trash2 size={15} />
            Delete session
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}

export default function History({
  rows,
  preview = false,
  more = '',
}: {
  rows: Session[]
  preview?: boolean
  more?: string
}) {
  const { edit } = useGrind()
  const [detail, setDetail] = useState<Session>()
  const [receipt, setReceipt] = useState<Session>()
  const [offset, setOffset] = useState(0)
  const pageSize = preview ? 5 : 25
  const last = Math.max(0, Math.ceil(rows.length / pageSize) - 1)
  const page = Math.min(offset, last)
  const visible = rows.slice(page * pageSize, page * pageSize + pageSize)
  return (
    <section className="panel gr-history">
      <div className="gr-panel-head gr-between">
        <h2>
          {preview ? 'Recent sessions' : 'Session history'} <span className="gr-count">{rows.length}</span>
        </h2>
        {preview && (
          <Button asChild size="sm" variant="ghost">
            <Link to={more || tracker + '/user/sessions'}>
              All sessions
              <ChevronRight size={14} />
            </Link>
          </Button>
        )}
      </div>
      <div className="table-scroll">
        <table className="data-table gr-table">
          <thead>
            <tr>
              <th>Spot or route</th>
              <th>Character</th>
              <th>Time</th>
              <th>Trash / hr</th>
              <th>Costs</th>
              <th>Net silver</th>
              <th>Silver / hr</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {visible.map((s) => {
              const t = totals(s)
              return (
                <tr key={s.id}>
                  <td>
                    <Button className="gr-text-button" variant="ghost" onClick={() => setDetail(s)}>
                      {s.spot}
                    </Button>
                    <small>
                      {dateLabel(s.date, true)} · {s.mode === 'life' ? s.skill : activities[s.mode]}
                      {t.unpriced ? ' · Missing prices' : ''}
                    </small>
                  </td>
                  <td>
                    <div className="gr-identity">
                      <Portrait name={s.className} />
                      <div>
                        {s.character || s.className || '—'}
                        <small>{[s.character ? s.className : '', s.spec].filter(Boolean).join(' · ')}</small>
                      </div>
                    </div>
                  </td>
                  <td>{timeLabel(s.seconds)}</td>
                  <td>{s.trash ? silver(t.trashHourly) : '—'}</td>
                  <td>
                    <Amount n={t.costs} />
                  </td>
                  <td>
                    <Amount n={t.net} />
                  </td>
                  <td>
                    <Amount n={t.hourly} highlight />
                  </td>
                  <td>
                    <div className="gr-row-tools">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => edit({ session: s })}
                        aria-label={'Edit ' + s.spot}
                      >
                        <Pencil size={15} />
                      </Button>
                      <RunMenu session={s} view={() => setDetail(s)} receipt={() => setReceipt(s)} />
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      {!preview && last > 0 && (
        <div className="gr-between gr-pagination">
          <span className="gr-caption">
            Page {page + 1} of {last + 1}
          </span>
          <div className="row">
            <Button size="sm" disabled={page === 0} onClick={() => setOffset(page - 1)}>
              <ChevronLeft size={14} />
              Previous
            </Button>
            <Button size="sm" disabled={page === last} onClick={() => setOffset(page + 1)}>
              Next
              <ChevronRight size={14} />
            </Button>
          </div>
        </div>
      )}
      {detail && <SessionDetails session={detail} close={() => setDetail(undefined)} />}
      {receipt && <CardReview source={{ session: receipt }} close={() => setReceipt(undefined)} />}
    </section>
  )
}
