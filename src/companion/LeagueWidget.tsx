import { useEffect, useRef } from 'react'
import { Crown, Shield, Trophy, TrendingUp } from 'lucide-react'
import { Progress, ToggleGroup } from 'radix-ui'
import { toast } from 'sonner'
import { Switch } from '@/components/ui'
import { silver } from '@/lib/format'
import { unlockSound, playSound } from '@/lib/soundLibrary'
import { useProfile } from '@/lib/state'
import { rankPeriods, type Chase, type Standing } from './chase'
import type { OverlaySettings, Widget } from './overlay'

type Options = { options: OverlaySettings; change: (value: OverlaySettings) => void; item?: Widget }
type SelectorProps<T extends string> = { title: string; value: T; labels: Record<T, string>; set: (next: T) => void }

export function WidgetChoice<T extends string>({ title, value, labels, set }: SelectorProps<T>) {
  return (
    <div className="cr-widget-range">
      <span>{title}</span>
      <ToggleGroup.Root
        type="single"
        aria-label={title}
        value={value}
        onValueChange={(v) => {
          if (v && Object.hasOwn(labels, v)) set(v as T)
        }}
      >
        {(Object.keys(labels) as T[]).map((k) => (
          <ToggleGroup.Item key={k} value={k}>
            {labels[k]}
          </ToggleGroup.Item>
        ))}
      </ToggleGroup.Root>
    </div>
  )
}
export function RankOptions({ options, change, item }: Options) {
  const rank = item ? item === 'league' : !options.hidden.includes('league')
  const chase = item ? item === 'chase' : !options.hidden.includes('chase')
  if (!rank && !chase) return null
  return (
    <div className="cr-rank-options">
      <WidgetChoice
        title="Ranking period"
        labels={rankPeriods}
        value={options.rankPeriod}
        set={(rankPeriod) => change({ ...options, rankPeriod })}
      />
      {rank && (
        <>
          <WidgetChoice
            title="Rank style"
            labels={{ compact: 'Compact', crest: 'Crest', strip: 'Strip' }}
            value={options.leagueStyle}
            set={(leagueStyle) => change({ ...options, leagueStyle })}
          />
          <Switch
            label="Rank only during play"
            checked={options.inSession}
            onChange={(inSession) => change({ ...options, inSession })}
          />
        </>
      )}
      {chase && (
        <>
          <WidgetChoice
            title="Chase board"
            labels={{ region: 'Region', rivals: 'Rivals' }}
            value={options.chaseBoard}
            set={(chaseBoard) => change({ ...options, chaseBoard })}
          />
          <Switch
            label="Chase only during play"
            checked={options.chaseInSession}
            onChange={(chaseInSession) => change({ ...options, chaseInSession })}
          />
          <Switch
            label="Rank-up chime"
            checked={options.chaseCue}
            onChange={(chaseCue) => {
              if (chaseCue) unlockSound()
              change({ ...options, chaseCue })
            }}
          />
          <small>
            Chase counts this draft toward a projected rank. Publish a run in the league to change your actual rank.
          </small>
        </>
      )}
    </div>
  )
}
export function RankWidget({ value, options }: { value: Standing; options: OverlaySettings }) {
  const name = rankPeriods[options.rankPeriod]
  const rank = '#' + value.rank + ' / ' + value.players
  if (options.leagueStyle === 'crest')
    return (
      <div className="cr-rank-crest">
        <div>
          <Shield size={53} strokeWidth={1.4} />
          <strong>#{value.rank}</strong>
        </div>
        <div>
          <b>{value.division}</b>
          <span>
            {name} · {value.players} players
          </span>
        </div>
      </div>
    )
  if (options.leagueStyle === 'strip')
    return (
      <div className="cr-rank-strip">
        <Trophy size={17} />
        <span>
          {name} · {value.division}
        </span>
        <b>{rank}</b>
      </div>
    )
  return (
    <>
      <div className="cr-mini-line">
        <span>
          {name} · {value.division}
        </span>
        <b>{rank}</b>
      </div>
      {value.rival && (
        <div className="cr-mini-line">
          <span title={value.rival.author}>To tie {value.rival.author}</span>
          <b>{silver(value.rival.gap, !options.fullSilver)}</b>
        </div>
      )}
    </>
  )
}
export function ChaseWidget({
  value,
  options,
  notify,
  runId,
}: {
  value: Chase
  options: OverlaySettings
  notify: boolean
  runId: string
}) {
  const owner = useProfile()?.id ?? 'guest'
  const { rank, projected, players, target, board, progress } = value
  const best = useRef<{ key: string; rank: number } | null>(null)
  const key = [runId, owner, board, options.rankPeriod].join('-')
  const caption = rankPeriods[options.rankPeriod] + (board === 'rivals' ? ' · Rivals' : ' · Region')
  useEffect(() => {
    if (!notify) return
    if (!best.current || best.current.key !== key) {
      best.current = { key, rank: projected }
      return
    }
    if (projected >= best.current.rank) return
    best.current.rank = projected
    if (projected >= rank || !options.chaseCue) return
    toast.success('Projected rank #' + projected, { description: caption + ' · includes this draft', id: 'cc-chase' })
    void playSound(owner, 'spark', 45).catch(() => {})
  }, [key, rank, projected, notify, caption, options.chaseCue, owner])
  return (
    <div className="cr-chase">
      <div className="cr-mini-line">
        <span>{caption}</span>
        <b>
          #{rank} → #{projected} / {players}
        </b>
      </div>
      {target ? (
        <div className="cr-mini-line">
          <span title={target.author}>To pass {target.author}</span>
          <b>{silver(target.gap, !options.fullSilver)}</b>
        </div>
      ) : (
        <div className="cr-mini-line">
          <Crown size={15} />
          <span>Leading this board</span>
        </div>
      )}
      <Progress.Root className="cr-progress" value={100 * progress} aria-label="Progress to next player">
        <Progress.Indicator style={{ transform: 'translateX(' + (progress - 1) * 100 + '%)' }} />
      </Progress.Root>
      <small>{projected < rank && <TrendingUp size={13} />}Projected with this draft</small>
    </div>
  )
}
