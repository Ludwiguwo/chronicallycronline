import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Copy, RefreshCw, RotateCcw, Settings2 } from 'lucide-react'
import { Button, Check, Input, ItemIcon, Modal, Select, Switch } from '@/components/ui'
import { copyText } from '@/lib/clipboard'
import { silver } from '@/lib/format'
import { NumberField } from '../shared'
import { MAX_PRICE } from '../prices'
import type { Lab } from './useLab'
import { resourceIcon, resourceName, resources, manualMarkets, type PricingMode } from './resources'
import type { Estimate } from './cost'

export const qty = (n: number) => n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const pct = (n: number, places = 2) => (100 * n).toFixed(places) + '%'
export const fmt = (n: number | undefined, compact = false) => (n == null ? '—' : silver(n, compact))
export const toOpts = (values: readonly (string | number)[]) =>
  values.map((v) => ({ value: String(v), label: String(v) }))
export const costText = (cost: Estimate, short = false) => fmt(cost.total, short) + (cost.missing.length ? '*' : '')
export function Silver({ cost, short = false }: { cost: Estimate; short?: boolean }) {
  return (
    <span
      className="enh-money"
      title={
        cost.missing.length
          ? 'Incomplete · ' + cost.missing.map(resourceName).join(', ')
          : silver(cost.total) + ' silver'
      }
    >
      {costText(cost, short)}
    </span>
  )
}

export function MarketLink({ id, sid, children }: { id?: number; sid?: number; children: ReactNode }) {
  return id ? (
    <Link className="enh-source" to={'/market/item/' + id + '/' + (sid ?? 0)}>
      {children}
      <ArrowUpRight size={12} />
    </Link>
  ) : (
    <>{children}</>
  )
}

export function LabStatus({ lab }: { lab: Lab }) {
  return (
    <div className="enh-price-status" role="status">
      {lab.mode === 'region' ? (
        <>
          <span>
            {lab.region} ·{' '}
            {lab.loading
              ? 'Loading prices…'
              : lab.error
                ? 'Some quotes are unavailable'
                : lab.source || 'Regional market'}
            {lab.asOf
              ? ' · ' + new Date(lab.asOf).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
              : ''}
          </span>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Refresh market prices"
            disabled={lab.loading}
            onClick={lab.refresh}
          >
            <RefreshCw size={14} />
          </Button>
        </>
      ) : lab.mode === 'example' ? (
        'EU example · 30 Dec 2026 · fixed prices'
      ) : (
        lab.mode + ' · manual prices only'
      )}
    </div>
  )
}
export function Missing({ ids, lab }: { ids: string[]; lab: Lab }) {
  const list = [...new Set(ids)]
  if (!list.length || lab.loading) return null
  return (
    <div className="lab-warning" role="status">
      * Subtotal only. Missing {list.map(resourceName).join(', ')}.{' '}
      <PricesButton lab={lab} label="Review prices" compact />
    </div>
  )
}
export function OptionalNumber({
  label,
  value,
  onChange,
  placeholder,
  max = 99999,
  min = 0,
  disabled = false,
}: {
  label: string
  value?: number
  onChange: (n?: number) => void
  placeholder?: number | string
  max?: number
  min?: number
  disabled?: boolean
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <Input
      aria-label={label}
      type="text"
      inputMode="numeric"
      disabled={disabled}
      placeholder={placeholder == null ? '' : String(placeholder)}
      value={draft ?? (value == null ? '' : silver(value))}
      onFocus={(e) => {
        setDraft(value == null ? '' : String(value))
        e.target.select()
      }}
      onBlur={() => {
        if (draft && +draft < min) onChange(min)
        setDraft(undefined)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
      onChange={(e) => {
        const raw = e.target.value.replace(/[, .]/g, '')
        if (raw === '') {
          setDraft('')
          onChange()
          return
        }
        if (!/^\d+$/.test(raw)) return
        const n = Math.min(max, Number(raw))
        setDraft(String(n))
        if (n >= min) onChange(n)
      }}
    />
  )
}
export function MaterialPrice({ id, lab }: { id: string; lab: Lab }) {
  const res = resources[id],
    source = lab.sources[id]
  if (!res || !source) return null
  const label = resourceName(id)
  const manual = lab.custom[id]
  return (
    <div className="lab-price">
      <ItemIcon id={resourceIcon(id)} size={32} name={label} />
      <div>
        <strong>
          {lab.mode === 'region' ? (
            <MarketLink id={res.item} sid={source.listed?.sid}>
              {label}
            </MarketLink>
          ) : (
            label
          )}
        </strong>
        <small>
          {source.source} · {source.value == null ? 'No quote' : silver(source.value)}
          {source.listed?.stock === 0 ? ' · none listed' : ''}
          {lab.taxes[id] ? ' · after tax' : ''}
        </small>
        {res.recipe && (
          <small>
            {Object.entries(res.recipe)
              .map(([k, n]) => n + ' × ' + resourceName(k))
              .join(' + ')}
          </small>
        )}
      </div>
      <div className="lab-price-actions">
        <OptionalNumber
          value={manual}
          max={id === 'cron' ? 1e8 : MAX_PRICE}
          label={label + ' custom price'}
          placeholder={source.value == null ? 'Set price' : silver(source.value)}
          onChange={(n) => lab.setPrice(id, n)}
        />
        <Check
          label="Tax"
          aria-label={'Tax ' + label}
          checked={!!lab.taxes[id]}
          onChange={(v) => lab.changeTax(id, v)}
        />
        <Button
          size="icon"
          variant="ghost"
          aria-label={'Reset ' + label}
          disabled={manual == null && !lab.taxes[id]}
          onClick={() => {
            lab.setPrice(id)
            lab.changeTax(id, false)
          }}
        >
          <RotateCcw size={14} />
        </Button>
      </div>
    </div>
  )
}
export function PricesButton({
  lab,
  label = 'Prices',
  compact = false,
}: {
  lab: Lab
  label?: string
  compact?: boolean
}) {
  const [open, setOpen] = useState(false),
    [search, setSearch] = useState('')
  const keys = lab.keys.filter((k) => resourceName(k).toLowerCase().includes(search.trim().toLowerCase()))
  return (
    <>
      <Button
        size={compact ? 'sm' : 'md'}
        onClick={() => {
          setOpen(true)
          setSearch('')
        }}
      >
        <Settings2 size={16} />
        {label}
      </Button>
      <Modal
        title="Enhancement prices"
        className="lab-price-modal"
        open={open}
        onOpenChange={setOpen}
        description="Changes save as you type. Clear a custom price to restore the quote. Tax values an item at 84.5% of its price."
      >
        <div className="lab-price-head">
          <Select
            label="Price source"
            value={lab.mode}
            onChange={(s) => lab.setMode(s as PricingMode)}
            options={[
              { value: 'region', label: lab.region + ' · regional market' },
              { value: 'example', label: 'EU example · 30 Dec 2026' },
              ...manualMarkets.map((value) => ({ value, label: value + ' · manual' })),
            ]}
          />
          <Input
            type="search"
            label="Find a material"
            placeholder="Search prices"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <LabStatus lab={lab} />
        {lab.mode === 'region' && (
          <small className="muted">
            Material prices are shared with the simulator and Gear Planner. Tax applies only to the Workshop
            calculators.
          </small>
        )}
        {lab.mode === 'example' && (
          <small className="muted">
            The example has its own overrides. Choose the regional market to use updated quotes.
          </small>
        )}
        <div className="lab-price-list">
          {open && keys.map((id) => <MaterialPrice lab={lab} key={id} id={id} />)}
          {!keys.length && <p>No matching materials.</p>}
        </div>
        <div className="enh-footer-actions">
          <Button variant="primary" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </Modal>
    </>
  )
}
export function GlobalInputs({ lab }: { lab: Lab }) {
  const { options: o, adjust } = lab
  return (
    <div className="lab-form">
      <Select
        label="Cron source"
        value={o.costume ? 'outfit' : 'vendor'}
        options={[
          { value: 'vendor', label: lab.custom.cron != null ? 'Custom Crons' : 'Vendor Crons' },
          { value: 'outfit', label: 'Costume extraction' },
        ]}
        onChange={(v) => adjust({ costume: v === 'outfit' })}
      />
      {o.costume && (
        <>
          <NumberField
            label="Outfit price"
            max={99999999999}
            value={o.outfit}
            onChange={(outfit) => adjust({ outfit })}
          />
          <NumberField
            label="Crons per outfit"
            min={1}
            max={99999}
            value={o.yield}
            onChange={(n) => adjust({ yield: n })}
          />
        </>
      )}
      <Select
        label="Valks bonus"
        value={String(o.valks)}
        options={toOpts([10, 11, 12, 13])}
        onChange={(v) => adjust({ valks: +v })}
      />
      <Select
        label="Permanent bonus"
        value={String(o.permanent)}
        options={toOpts([0, 1, 2, 3, 4, 5])}
        onChange={(v) => adjust({ permanent: +v })}
      />
      <Switch label="Exclude stack cost" checked={o.free} onChange={(free) => adjust({ free })} />
      <div className="enh-hint">
        One Cron · {fmt(lab.ctx.book.cron)} silver{o.costume ? ' at full yield' : ''}
      </div>
    </div>
  )
}
export function EstimateDetail({ cost, lab, copy = true }: { cost: Estimate; lab: Lab; copy?: boolean }) {
  const entries = Object.entries(cost.items).filter(([, n]) => n > 0)
  return (
    <>
      <div className="lab-ledger">
        {entries.map(([key, n]) => (
          <div key={key}>
            <ItemIcon id={resourceIcon(key)} name={resourceName(key)} size={27} />
            <span>
              {resourceName(key)}
              <small>
                {qty(n)} × {fmt(lab.ctx.book[key])}
              </small>
            </span>
            <strong>{lab.ctx.book[key] == null ? '—' : fmt(n * lab.ctx.book[key]!)}</strong>
          </div>
        ))}
        {!!cost.stacks && Number.isFinite(cost.stacks) && (
          <div>
            <span />
            <span>Consumed stacks & Valks</span>
            <strong>{fmt(cost.stacks - (cost.recoveryStacks ?? 0))}</strong>
          </div>
        )}
        {!!cost.recoveryStacks && Number.isFinite(cost.recoveryStacks) && (
          <div>
            <span />
            <span>Stacks for recovering lost grades</span>
            <strong>{fmt(cost.recoveryStacks)}</strong>
          </div>
        )}
        <div>
          <span />
          <b>{cost.missing.length ? 'Subtotal' : 'Total silver'}</b>
          <strong>
            <Silver cost={cost} />
          </strong>
        </div>
      </div>
      <Missing ids={cost.missing} lab={lab} />
      {copy && (
        <Button
          size="sm"
          onClick={() =>
            copyText(
              [...entries.map(([id, n]) => resourceName(id) + ' × ' + qty(n)), 'Silver · ' + costText(cost)].join('\n'),
              'Breakdown copied',
            )
          }
        >
          <Copy size={14} />
          Copy breakdown
        </Button>
      )}
    </>
  )
}
