import { ChevronDown, ExternalLink, Info, Moon, Sun } from 'lucide-react'
import { Collapsible } from 'radix-ui'
import { Link } from 'react-router-dom'
import { useBoard } from '@/features/boss/board'
import { activeBuffs, buffs } from '@/features/boss/reports'
import { useNow } from '@/lib/time'

const guide = 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=339'

// A report concerns one channel. Never feed an inferred player location or a
// temporary channel effect into build calculations, comparisons or snapshots.
export function ChannelBlessings() {
  const { entries, error, checked, region } = useBoard('server-buffs')
  const now = useNow(10_000)
  const reports = activeBuffs(entries, now).filter(({ data }) => data.buff === 'sun' || data.buff === 'moon')
  const effects = [...new Set(reports.map(({ data }) => buffs[data.buff].effect))].sort()
  return (
    <Collapsible.Root className="gear-blessings">
      <Collapsible.Trigger className="gear-blessing-trigger" data-highlight={effects.length > 0 && !error}>
        <Info size={15} aria-hidden />
        <span>
          {effects.length && !error ? effects.join(' · ') + ' reported in ' + region : 'AP or DP off by one?'}
        </span>
        <ChevronDown size={15} aria-hidden />
      </Collapsible.Trigger>
      <Collapsible.Content className="gear-blessing-info">
        <p>
          Warm Sun grants 1 AP and Soft Moon grants 1 DP for up to 3 hours on a single channel. Use the sun and moon on the gear wheel to apply them. Channel reports never change your stats automatically.
        </p>
        {error ? (
          <p>Channel reports are unavailable.</p>
        ) : !checked ? (
          <p>Checking {region} reports…</p>
        ) : reports.length ? (
          <>
            <p>Recent player reports · {region}. Check your channel in game.</p>
            <ul aria-label="Reported channel blessings">
              {reports.map(({ id, data, end }) => {
                const Icon = data.buff === 'sun' ? Sun : Moon
                return (
                  <li key={id}>
                    <Icon size={15} aria-label={buffs[data.buff].short} />
                    <span>
                      {data.place}
                      {data.source && <small>{data.source}</small>}
                    </span>
                    <b>{buffs[data.buff].effect}</b>
                    <time dateTime={new Date(end).toISOString()}>
                      {Math.max(1, Math.ceil((end - now) / 60_000))} min
                    </time>
                  </li>
                )
              })}
            </ul>
          </>
        ) : (
          <p>No active AP or DP reports for {region}.</p>
        )}
        <div className="row">
          <Link to="/server-buffs">Server buffs</Link>
          <a href={guide} target="_blank" rel="noopener noreferrer">
            Black Shrine guide <ExternalLink size={12} aria-hidden />
          </a>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  )
}
