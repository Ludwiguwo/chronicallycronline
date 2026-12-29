import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowUpRight, CalendarClock, CheckCircle2, Check, Plus, RotateCcw, Ticket, Undo2 } from 'lucide-react'
import { toast } from 'sonner'
import clsx from 'clsx'
import { coupons, redemption, validCode, type Coupon } from '@/data/coupons'
import { Button, Empty, Input, Modal, PageTitle, Select, Tabs } from '@/components/ui'
import { CopyCode, RewardIcon, useClaimed, rewardLabel } from '@/components/Coupon'
import { FilterInput } from '@/components/FilterInput'
import { BoardStatus, EntryActions } from '@/components/Community'
import { Auth } from '@/components/Auth'
import { shortDate } from '@/lib/format'
import { useNow } from '@/lib/time'
import { useCommunity } from '@/lib/board'
import { suggestionSchema, cleanCode } from '@/lib/contributions'
import { useAuth } from '@/lib/state'
import { copyText } from '@/lib/clipboard'
import '@/styles/coupons.css'

function CouponRow({
  coupon,
  now,
  claimed,
  toggle,
}: {
  coupon: Coupon
  now: number
  claimed: boolean
  toggle: () => void
}) {
  const active = validCode(coupon, now)
  const soon = active && Date.parse(coupon.end + 'T23:59:59Z') - now < 7 * 86400000
  return (
    <article className={clsx('cp-row panel', { claimed, expired: !active })}>
      <div className="cp-main">
        <h2>{coupon.code}</h2>
        <div className={clsx('cp-end', { soon })}>
          <CalendarClock size={14} />
          {active ? 'Ends ' : 'Ended '}
          {shortDate(coupon.end, true)}
        </div>
        <small>{coupon.maintenance ? 'Before maintenance' : '23:59 UTC'}</small>
      </div>
      <div className="cp-items">
        {coupon.rewards.map((r) => (
          <div key={r.name}>
            <RewardIcon reward={r} />
            <span>{rewardLabel(r)}</span>
          </div>
        ))}
      </div>
      <div className="cp-actions">
        {active && <CopyCode coupon={coupon} full />}
        {(active || claimed) && (
          <Button size="sm" variant="ghost" aria-pressed={claimed} onClick={toggle}>
            {claimed ? (
              <>
                <Undo2 size={14} />
                Undo claim
              </>
            ) : (
              <>
                <Check size={15} />
                Mark claimed
              </>
            )}
          </Button>
        )}
        <a className="cc-more-link" href={coupon.source} rel="noreferrer" target="_blank">
          Announcement <ArrowUpRight size={14} />
        </a>
      </div>
    </article>
  )
}
export default function Coupons() {
  const now = useNow(60_000)
  const [claimed, setClaimed] = useClaimed()
  const [q, setQ] = useState('')
  const [sort, setSort] = useState('recent')
  const [params, change] = useSearchParams()
  const board = useCommunity('coupons', suggestionSchema, true)
  const [suggest, setSuggest] = useState(false)
  const [login, setLogin] = useState(false)
  const [error, setError] = useState('')
  const active = coupons.filter((c) => validCode(c, now) && !claimed.includes(c.code))
  const redeemed = coupons.filter((c) => claimed.includes(c.code))
  const expired = coupons.filter((c) => !validCode(c, now) && !claimed.includes(c.code))
  const choices = [
    { value: 'available', label: 'Available (' + active.length + ')' },
    { value: 'claimed', label: 'Claimed (' + redeemed.length + ')' },
    { value: 'expired', label: 'Expired (' + expired.length + ')' },
    { value: 'community', label: 'Community · ' + board.region },
  ]
  const tab = choices.find((c) => c.value === params.get('tab'))?.value ?? 'available'
  const switchTab = (v: string) => {
    change(v === 'available' ? {} : { tab: v })
    setQ('')
  }
  const query = q.trim().toLowerCase()
  const items = (tab === 'available' ? active : tab === 'claimed' ? redeemed : expired)
    .filter((c) => c.code.includes(cleanCode(query)) || c.rewards.some((r) => r.name.toLowerCase().includes(query)))
    .sort((a, b) => (sort === 'end' ? a.end.localeCompare(b.end) : b.release.localeCompare(a.release)))
  const entries = board.entries.filter(
    (e) => e.data.code.includes(cleanCode(query)) || e.data.reward.toLowerCase().includes(query),
  )
  function toggle(c: Coupon) {
    const marked = claimed.includes(c.code)
    setClaimed((list) => (marked ? list.filter((k) => k !== c.code) : [c.code, ...list]))
    toast.success(c.code + (marked ? ' marked unclaimed' : ' marked claimed'), {
      action: {
        label: 'Undo',
        onClick: () =>
          setClaimed((list) => (marked ? [...new Set([...list, c.code])] : list.filter((k) => k !== c.code))),
      },
    })
  }
  async function publish(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const result = suggestionSchema.safeParse(Object.fromEntries(new FormData(e.currentTarget)))
    if (!result.success) {
      setError('Use 6 to 20 letters or digits, give the reward and name the source.')
      return
    }
    if (
      coupons.some((c) => c.code === result.data.code) ||
      board.entries.some((c) => c.data.code === result.data.code)
    ) {
      setError('That coupon is already listed.')
      return
    }
    if (await board.publish(result.data)) {
      setSuggest(false)
      switchTab('community')
      toast.success('Code posted for the ' + board.region + ' community.')
    }
  }
  return (
    <div className="cp-page">
      <PageTitle
        title="Coupon Codes"
        description={
          <>
            Official PC NA/EU rewards.{' '}
            <Link className="cc-inline-link" to="/guides/post/redeem-coupons">
              How to redeem
              <ArrowUpRight size={14} />
            </Link>
          </>
        }
      >
        <Button
          onClick={() => {
            setError('')
            if (board.profile) setSuggest(true)
            else setLogin(true)
          }}
        >
          <Plus size={16} />
          Suggest a code
        </Button>
        <Button variant="primary" asChild>
          <a href={redemption} target="_blank" rel="noreferrer">
            Redeem at Pearl Abyss
            <ArrowUpRight size={16} />
          </a>
        </Button>
      </PageTitle>
      <div className="cc-toolbar cp-toolbar">
        <Tabs value={tab} onChange={switchTab} options={choices} aria-label="Coupon status" />
        <div className="row">
          <FilterInput label="Search codes or rewards" value={q} onChange={setQ} />
          {tab !== 'community' && (
            <Select
              aria-label="Sort coupons"
              options={[
                { label: 'Newest', value: 'recent' },
                { label: 'Ending first', value: 'end' },
              ]}
              value={sort}
              onChange={setSort}
            />
          )}
        </div>
      </div>
      {tab === 'community' ? (
        <>
          <p className="cc-note cp-advice">
            Players submitted these codes for PC {board.region}. They are unverified. Only enter codes in the game or on
            the official Pearl Abyss website.
          </p>
          <BoardStatus board={board} />
          <div className="cp-results">
            {entries.map((e) => (
              <article key={e.id} className="cp-row panel">
                <div className="cp-main">
                  <h2>{e.data.code}</h2>
                  <small>{e.data.end ? 'Reported end ' + shortDate(e.data.end, true) : 'End date unknown'}</small>
                </div>
                <div className="cp-report">
                  <strong>{e.data.reward}</strong>
                  <p>Source · {e.data.source}</p>
                  <small>
                    {e.author} · {shortDate(e.createdAt, true)}
                  </small>
                </div>
                <div className="cp-actions">
                  <Button size="sm" onClick={() => void copyText(e.data.code)}>
                    Copy code
                  </Button>
                  <EntryActions board={board} entry={e} />
                </div>
              </article>
            ))}
          </div>
          {!entries.length && !board.loading && !board.failed && (
            <Empty
              title={q ? 'No matching codes' : 'No suggestions in ' + board.region}
              description="Suggestions will appear here after a player publishes one."
            />
          )}
        </>
      ) : (
        <>
          <div className="cp-results">
            {items.map((c) => (
              <CouponRow
                key={c.code}
                coupon={c}
                now={now}
                claimed={claimed.includes(c.code)}
                toggle={() => toggle(c)}
              />
            ))}
          </div>
          {!items.length && (
            <Empty
              title={
                q
                  ? 'No matching codes'
                  : tab === 'claimed'
                    ? 'No codes marked claimed'
                    : tab === 'available'
                      ? 'All caught up'
                      : 'No expired codes'
              }
              description={
                q
                  ? 'Search for the reward name or part of the code.'
                  : tab === 'claimed'
                    ? 'Mark a coupon after you redeem it with Pearl Abyss.'
                    : 'Check again after the next announcement.'
              }
            >
              {q ? (
                <Button onClick={() => setQ('')}>
                  <RotateCcw size={15} />
                  Reset search
                </Button>
              ) : (
                tab !== 'available' && (
                  <Button onClick={() => switchTab('available')}>
                    <Ticket size={15} />
                    Available codes
                  </Button>
                )
              )}
            </Empty>
          )}
          <p className="cc-note cp-advice">
            <CheckCircle2 size={15} />
            Claims are personal reminders. Check the announcement for eligibility and exact maintenance deadlines.
          </p>
        </>
      )}
      <Auth
        open={login}
        onOpenChange={(v) => {
          setLogin(v)
          if (!v && useAuth.getState().profile) setSuggest(true)
        }}
      />
      <Modal
        open={suggest && !!board.profile}
        onOpenChange={setSuggest}
        title="Suggest a coupon"
        description={
          'Share a public suggestion for PC ' + board.region + '. Your family name will appear with the code.'
        }
      >
        <form className="cc-form-box" onSubmit={publish}>
          <Input name="code" label="Coupon code" required placeholder="Letters and numbers" maxLength={24} />
          <Input name="reward" label="Reward" required maxLength={120} placeholder="Item and quantity" />
          <Input name="source" label="Source" required maxLength={130} placeholder="Event or announcement name" />
          <Input name="end" type="date" label="Expiry date (optional)" min={new Date(now).toISOString().slice(0, 10)} />
          {error && (
            <p role="alert" className="cc-error">
              {error}
            </p>
          )}
          <Button variant="primary" type="submit" loading={board.busy}>
            Publish suggestion
          </Button>
        </form>
      </Modal>
    </div>
  )
}
