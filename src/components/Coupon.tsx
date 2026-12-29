import { useState, useEffect } from 'react'
import { Tooltip } from 'radix-ui'
import { Check, Copy, Gift, Package, Ticket, CalendarClock, FlaskConical, BookOpen, Leaf, Backpack } from 'lucide-react'
import { rewardImages, type Reward, type Coupon } from '@/data/coupons'
import { copyText } from '@/lib/clipboard'
import { shortDate } from '@/lib/format'
import { useSaved } from '@/lib/state'
const empty: string[] = []
export function useClaimed() {
  return useSaved('coupons.claimed', empty)
}
export const rewardLabel = (r: Reward) => (r.qty === 1 ? '' : r.qty.toLocaleString('en-US') + ' × ') + r.name
export function RewardIcon({ reward }: { reward: Reward }) {
  const Icon =
    (
      {
        inventory: Backpack,
        blessing: Gift,
        hunger: FlaskConical,
        oldmoon: BookOpen,
        kama: Leaf,
        pack: Package,
      } as Record<string, typeof Gift>
    )[reward.image] ?? Ticket
  return (
    <span className="cc-reward" title={rewardLabel(reward)}>
      {rewardImages.has(reward.image) ? (
        <img src={'/images/rewards/' + reward.image + '.webp'} alt={reward.name} />
      ) : (
        <Icon size={22} aria-label={reward.name} />
      )}
      {reward.qty > 1 && <b>{reward.qty >= 1000 ? reward.qty / 1000 + 'k' : reward.qty}</b>}
    </span>
  )
}
export function CopyCode({ coupon, full = false }: { coupon: Coupon; full?: boolean }) {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2200)
    return () => clearTimeout(id)
  }, [copied])
  async function copy() {
    if (await copyText(coupon.code, 'Copied ' + coupon.code)) setCopied(true)
  }
  return (
    <Tooltip.Root delayDuration={230}>
      <Tooltip.Trigger asChild>
        <button
          type="button"
          className={'copy-code' + (copied ? ' copied' : '') + (full ? ' full' : '')}
          aria-label={'Copy ' + coupon.code}
          onClick={copy}
        >
          {copied ? <Check size={17} /> : <Copy size={16} />}
          {full && (copied ? 'Copied' : 'Copy code')}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="cc-hint" sideOffset={7}>
          {copied ? 'Code copied' : 'Copy coupon code'}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
export function CouponPreview({ coupon }: { coupon: Coupon }) {
  return (
    <div className="coupon-preview">
      <RewardIcon reward={coupon.rewards[0]} />
      <div className="coupon-summary">
        <strong>{coupon.code}</strong>
        <small title={coupon.maintenance ? 'Before maintenance' : '23:59 UTC'}>
          <CalendarClock size={12} />
          Ends {shortDate(coupon.end, true)}
        </small>
      </div>
      <CopyCode coupon={coupon} />
    </div>
  )
}
