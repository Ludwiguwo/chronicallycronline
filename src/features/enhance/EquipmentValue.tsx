import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { silver } from '@/lib/format'
import { useRegion } from '@/lib/state'
import { rankName, type Gear } from './gear'
import { weaponInfo } from './equipment'
import { GearIcon } from './items'
import { listingId, readItemQuotes, valueAt, variantsPath, type ItemQuotes } from './valuation'

type StageInfo = { label: string; stage: number }
type RequestState = { key: string; quotes?: ItemQuotes }

function useItemQuotes(piece: Gear) {
  const region = useRegion()
  const id = listingId(piece)
  const [version, bump] = useState(0)
  const [result, set] = useState<RequestState>()
  const key = region + '/' + id + '/' + version
  useEffect(() => {
    if (!id) return
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
        const data = await api<unknown>(variantsPath(region, id), { signal })
        if (!controller.signal.aborted) set({ key, quotes: readItemQuotes(data, region, id) })
      } catch {
        if (!controller.signal.aborted) set({ key })
      }
    }, 140)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [key, id, region])
  const current = result?.key === key ? result : undefined
  return {
    region,
    loading: !!id && !current,
    quotes: current?.quotes,
    refresh: () => bump((n) => n + 1),
  }
}

export function ValueSummary({
  piece,
  stages,
  region,
  quotes,
  loading,
  refresh,
}: {
  piece: Gear
  stages: StageInfo[]
  region: string
  quotes?: ItemQuotes
  loading: boolean
  refresh: () => void
}) {
  const id = listingId(piece)
  const info = weaponInfo(piece)
  const branch = piece.id === 'slumbering-2' || piece.id === 'slumbering-3' ? ' · DR variant' : ''
  const source = quotes?.id === id && quotes?.region === region ? quotes : undefined
  const at = source && new Date(source.asOf).toISOString()
  return (
    <div className="enh-value">
      <div className="enh-value-title">
        <GearIcon piece={piece} size={38} />
        <div>
          <strong>{piece.name}</strong>
          <small>
            PC {region}
            {id ? ' · #' + id : ''}
            {branch}
            {info && ' · ' + info.slot + ' · ' + info.classes.join(' / ')}
          </small>
        </div>
        {id && (
          <Button
            size="icon"
            variant="ghost"
            aria-label="Refresh equipment value"
            title="Refresh equipment value"
            disabled={loading}
            onClick={refresh}
          >
            <RefreshCw size={15} />
          </Button>
        )}
      </div>
      {id ? (
        <>
          <dl className="enh-value-grid" aria-label="Estimated market value">
            {stages.map(({ stage, label }) => {
              const exact = valueAt(source, region, piece, stage)
              const name = rankName(piece, stage)
              return (
                <div key={stage}>
                  <dt>
                    {label} · {name}
                  </dt>
                  <dd>
                    {exact ? (
                      <Link
                        to={exact.url}
                        title={
                          silver(exact.basePrice) +
                          ' silver' +
                          (exact.currentStock != null ? ' · ' + silver(exact.currentStock) + ' in stock' : '')
                        }
                        aria-label={name + ' ' + piece.name + ' · ' + silver(exact.basePrice) + ' silver · Open market'}
                      >
                        {silver(exact.basePrice, true)} <ArrowUpRight size={13} aria-hidden />
                      </Link>
                    ) : (
                      <span className="muted">{loading ? 'Loading…' : 'Unpriced'}</span>
                    )}
                  </dd>
                </div>
              )
            })}
          </dl>
          <p className="enh-hint" role="status">
            {source && at ? (
              <>
                Estimated market value · {source.source} ·{' '}
                <time dateTime={at}>{at.slice(0, 16).replace('T', ' ')} UTC</time>
                {source.stale && <span className="enh-warn"> · Cached</span>}
              </>
            ) : loading ? (
              'Loading regional market estimates…'
            ) : (
              'Market unavailable. Retry to check this item’s exact tiers.'
            )}
          </p>
        </>
      ) : (
        <p className="enh-hint">No verified market listing for this equipment.</p>
      )}
    </div>
  )
}

export function EquipmentValue({ piece, stages }: { piece: Gear; stages: StageInfo[] }) {
  const quotes = useItemQuotes(piece)
  return <ValueSummary piece={piece} stages={stages} {...quotes} />
}
