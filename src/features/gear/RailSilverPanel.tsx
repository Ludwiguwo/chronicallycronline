import { GearLinks, UtilityLinks as EnhancementLinks } from './LabLinks'
import { SilverDetails } from './RailFlyout'
import { Fragment, useMemo } from 'react'
import { Settings } from 'lucide-react'
import { Button, ItemIcon } from '@/components/ui'
import { compactSilver, railRequests, railSilver, type SilverItem, type SilverGroup } from './railSilver'
import { PriceNote, Tip, usePlanner } from './shared'
import { usePrices } from './usePrices'

const badges = {
  REF: 'EU reference price · December 2026',
  MKT: 'Market price',
  ENH: 'Avg. enhance cost',
  RFM: 'Reform materials',
  SET: 'Custom price',
}
const colors = [
  '#489cec',
  '#a17cec',
  '#ecc544',
  '#3bbcaf',
  '#e47a8c',
  '#9eabbf',
  '#f99151',
  '#6ab870',
  '#7c92d3',
  '#bc7f98',
  '#68bdd7',
  '#cc9d7a',
]

function SilverIcon({ item }: { item: SilverItem }) {
  return (
    <span className="gear-rail-piece" data-grade={item.grade}>
      {item.icon ? (
        <ItemIcon id={item.icon} size={28} />
      ) : (
        item.image && <img src={item.image} width={28} height={28} alt="" />
      )}
      {item.mark && <b>{item.mark}</b>}
    </span>
  )
}

function TotalValue({ value, preset, planned }: { value: string; preset: SilverGroup; planned: SilverGroup }) {
  const label = (
    <>
      Total Value
      <strong>
        {value}
        <ItemIcon id={1} size={18} />
      </strong>
    </>
  )
  const groups = [preset, planned].filter((group) => group.items.length)
  if (!groups.length) return <div>{label}</div>
  return (
    <SilverDetails
      label={
        groups.length > 1
          ? 'Crystal preset and planned lightstones'
          : preset.items.length
            ? 'Crystal preset value'
            : 'Planned lightstones'
      }
      trigger={
        <button type="button" className="gear-rail-total-trigger">
          {label}
        </button>
      }
    >
      {groups.map((group) => (
        <Fragment key={group.name}>
          <header>
            {group.name}
            <strong>{compactSilver(group.total)}</strong>
          </header>
          {group.items.map((item) => (
            <div key={item.key}>
              <SilverIcon item={item} />
              <span>
                {item.name}
                {item.badge === 'REF' ? ' · REF' : ''}
              </span>
              <b>{item.missing ? 'Unpriced' : compactSilver(item.total)}</b>
            </div>
          ))}
        </Fragment>
      ))}
      {planned.items.length > 0 && <footer>Stones in empty artifact slots count only toward Total Value.</footer>}
    </SilverDetails>
  )
}

function SilverRow({ item, loading }: { item: SilverItem; loading: boolean }) {
  const { b } = usePlanner()
  if (item.empty)
    return (
      <div className="gear-rail-cost" data-empty>
        <SilverIcon item={item} />
        <span>{item.name}</span>
        <b>—</b>
      </div>
    )
  const known = item.lines.length === 0 || item.lines.some((line) => line.value !== undefined)
  return (
    <SilverDetails
      label={item.name + ' cost breakdown'}
      trigger={
        <button type="button" className="gear-rail-cost" data-grade={item.grade}>
          <SilverIcon item={item} />
          <span>{item.name}</span>
          {item.badge && (
            <small data-source={item.badge} aria-label={badges[item.badge]}>
              {item.badge}
            </small>
          )}
          <b>{loading && item.missing ? '…' : known ? compactSilver(item.total) : '—'}</b>
        </button>
      }
    >
      <header>
        <SilverIcon item={item} />
        <span>{item.name}</span>
      </header>
      <CostLines item={item} loading={loading} />
      {item.equipment && <GearLinks from={item.equipment} cls={b.cls} slot={item.key} />}
      {item.life && <EnhancementLinks source={item.life} />}
      <footer>
        <span>{item.missing ? 'Known cost' : 'Total Cost'}</span>
        <strong>{known ? compactSilver(item.total) : '—'}</strong>
      </footer>
    </SilverDetails>
  )
}

function CostLines({ item, loading }: { item: SilverItem; loading: boolean }) {
  const [base, upgrade] = item.lines
  const cost = (value?: number) => (value !== undefined ? compactSilver(value) : loading ? '…' : 'Unpriced')
  const modeled = base?.kind === 'exchange'
  const steps = upgrade?.kind === 'upgrade'
  const subtotal = modeled && base.value !== undefined ? base.value + (steps ? (upgrade.value ?? 0) : 0) : undefined
  const extras = modeled ? item.lines.slice(steps ? 2 : 1) : item.lines
  return (
    <>
      {modeled && (
        <>
          {item.badge === 'ENH' && (
            <div>
              <span>Avg. enhance cost</span>
              <b>{cost(subtotal)}</b>
            </div>
          )}
          <div>
            <span>
              Base item cost<small>{base.detail}</small>
            </span>
            <b>{cost(item.badge === 'RFM' ? subtotal : base.value)}</b>
          </div>
          {steps && (
            <div>
              <span>Enhancing</span>
              <b>{upgrade.detail}</b>
            </div>
          )}
          {steps && upgrade.stacks?.some(Boolean) && (
            <div>
              <span>
                Starting stacks<small>{upgrade.stacks.join(' → ')}</small>
              </span>
              <b>{cost(upgrade.value)}</b>
            </div>
          )}
          {steps && upgrade.listed !== undefined && (
            <div>
              <span>Buy at this grade</span>
              <b>{cost(upgrade.listed)}</b>
            </div>
          )}
        </>
      )}
      {extras.map((line, i) => (
        <div key={i}>
          {line.icon && <ItemIcon id={line.icon} name={line.detail} size={22} />}
          <span>
            {line.label}
            {line.detail && <small>{line.detail}</small>}
          </span>
          <b>{cost(line.value)}</b>
        </div>
      ))}
    </>
  )
}

export default function RailSilver() {
  const { b, open } = usePlanner()
  const request = useMemo(() => railRequests(b), [b])
  const prices = usePrices(request)
  const { prices: basic, variants, variantSids, manual, region } = prices.book
  const { total, groups, preset, planned, empty, shares, missing } = useMemo(
    () => railSilver(b, { prices: basic, variants, variantSids, manual, region }),
    [b, basic, variants, variantSids, manual, region],
  )
  if (empty)
    return (
      <div className="gear-rail-empty">
        <ItemIcon id={1} size={28} />
        <strong>Nothing to see here...</strong>
        <p>Build your character to see how much silver it is worth.</p>
      </div>
    )
  return (
    <>
      <div className="gear-rail-card gear-rail-valuation">
        <div className="gear-rail-total">
          <TotalValue
            value={prices.loading && missing ? '…' : compactSilver(total)}
            preset={preset}
            planned={planned}
          />
          <Tip text="Material prices">
            <Button size="icon" aria-label="Material prices" onClick={() => open('prices')}>
              <Settings size={16} />
            </Button>
          </Tip>
        </div>
        {!!shares.length && !(prices.loading && missing) && (
          <>
            <div className="gear-rail-bar" aria-hidden>
              {shares.map((share, i) => (
                <span key={share.name} style={{ width: share.percent + '%', background: colors[i] }} />
              ))}
            </div>
            {shares.map((share, i) => (
              <div key={share.name} className="gear-rail-share">
                <span style={{ background: colors[i] }} />
                {share.name}
                <small>{Math.round(share.percent)}%</small>
                <b>{compactSilver(share.value)}</b>
              </div>
            ))}
          </>
        )}
        {[...groups, preset].some((group) => group.items.some((item) => item.badge === 'REF')) && (
          <p className="gear-rail-missing">
            REF uses EU builder prices from December 2026 for items absent from the market.
          </p>
        )}
        {!prices.loading && missing > 0 && (
          <p className="gear-rail-missing" role="status">
            Known prices only · {missing} unpriced
          </p>
        )}
      </div>
      {groups.map((group) => (
        <section key={group.name} className="gear-rail-card" aria-label={group.name}>
          <h3 className="gear-rail-label">
            {group.name}
            <span>{prices.loading && group.missing ? '…' : compactSilver(group.total)}</span>
          </h3>
          {group.items.map((item) => (
            <SilverRow item={item} loading={prices.loading} key={item.key} />
          ))}
        </section>
      ))}
      <PriceNote prices={prices} />
    </>
  )
}
