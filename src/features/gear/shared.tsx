import { createContext, useContext, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { DropdownMenu, Progress, Tooltip } from 'radix-ui'
import NumberFlow from '@number-flow/react'
import clsx from 'clsx'
import { ArrowUpRight, Check, ChevronDown, CircleHelp, Info, RefreshCw, Search, X } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { type Build, type Library, type Part, type Summary, partPaths, templates } from './build'
import { amount, entries, statNames, type Stats } from './stats'
import type { Prices } from './usePrices'
import type { LoadoutKind, LoadoutShelf, LoadoutShelves } from './loadoutPresets'
import type { createPlannerSession } from './plannerSession'

export type DialogType = 'new' | 'rename' | 'copy' | 'delete' | 'import' | 'share' | 'apply' | 'about' | 'prices' | ''
export type PlannerContext = {
  session?: ReturnType<typeof createPlannerSession>
  draftSession?: ReturnType<typeof createPlannerSession>
  b: Build
  library: Library
  summary: Summary
  part: Part
  change: (patch: Partial<Build>, message?: string) => boolean
  changeSaved?: (id: string, patch: Partial<Build>, message?: string) => boolean
  insert: (build: Build, characterOf?: string, clonePresets?: boolean, keepActive?: boolean) => boolean
  previewShelves?: LoadoutShelves
  saveLoadouts?: (kind: LoadoutKind, shelf: LoadoutShelf, patch?: Partial<Build>, target?: string) => boolean
  separateCharacter?: () => void
  pick: (id: string) => void
  remove: (id?: string) => boolean | void
  updateOthers?: (edit: (other: Build) => Build) => boolean
  reorder?: (from: string, to: string) => void
  undo?: () => void
  redo?: () => void
  open: (which: DialogType) => void
}
export const Planner = createContext<PlannerContext | null>(null)
export function usePlanner() {
  return useContext(Planner)!
}

export const options = (values: readonly string[]) => values.map((v) => ({ value: v, label: v }))
export const choices = (values: Record<string, string>) =>
  Object.entries(values).map(([value, label]) => ({ value, label }))
export const route = (sub: string) => partPaths.build + '/' + sub
export const wiki = (n: number) =>
  n >= 1000
    ? 'https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=' + n + '&countryType=en-US'
    : 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=' + n
export function Source({ id, children }: { id: number; children: ReactNode }) {
  return (
    <a className="gear-source" href={wiki(id)} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={13} />
    </a>
  )
}
export function SearchBox({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string
  onChange: (q: string) => void
  label?: string
  placeholder: string
}) {
  return (
    <div className="gear-search">
      <Search size={16} aria-hidden />
      <Input
        value={value}
        aria-label={label ?? placeholder}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <Button size="icon" aria-label="Clear search" variant="ghost" onClick={() => onChange('')}>
          <X size={15} />
        </Button>
      )}
    </div>
  )
}
// Local drafts let users clear and type a minus sign or decimal point without
// pushing partial strings, NaN or out-of-range values into the saved build.
type NumericProps = {
  value: number
  onChange: (n: number) => void
  label?: string
  aria?: string
  min?: number
  max?: number
  step?: number
  disabled?: boolean
}
export function Numeric({ value, onChange, label, aria, min = 0, max = 100000, step = 1, disabled }: NumericProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const parse = (v: string) => Math.min(max, Math.max(min, Number((Math.round(Number(v) / step) * step).toFixed(3))))
  return (
    <Input
      label={label}
      aria-label={aria ?? label}
      type="number"
      disabled={disabled}
      min={min}
      max={max}
      step={step}
      value={draft ?? String(value)}
      onChange={(e) => {
        const v = e.currentTarget.value
        setDraft(v)
        if (v !== '' && Number.isFinite(Number(v)) && Number(v) >= min && Number(v) <= max && parse(v) !== value)
          onChange(parse(v))
      }}
      onBlur={(e) => {
        const v = e.currentTarget.value
        if (v !== '' && Number.isFinite(Number(v)) && parse(v) !== value) onChange(parse(v))
        setDraft(null)
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur()
      }}
    />
  )
}
export function PriceInput({
  value,
  onChange,
  label,
  placeholder,
  max = 1e14,
}: {
  value?: number
  onChange: (v: number | undefined) => void
  label: string
  placeholder?: string
  max?: number
}) {
  return (
    <Input
      aria-label={label}
      title={label}
      placeholder={placeholder ?? 'Market'}
      type="number"
      min="0"
      max={max}
      step={1}
      value={value ?? ''}
      onChange={(e) => {
        const v = e.currentTarget.value
        onChange(v === '' ? undefined : Math.min(max, Math.max(0, Math.round(Number(v)))))
      }}
    />
  )
}
type TipProps = { children: ReactNode; text: ReactNode; item?: boolean; keyboard?: boolean }
export function Tip({ children, text, item, keyboard }: TipProps) {
  if (item)
    return (
      <ItemTip text={text} keyboard={keyboard}>
        {children}
      </ItemTip>
    )
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content sideOffset={7} collisionPadding={14} className="gear-tooltip">
          {text}
          <Tooltip.Arrow />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}

// Use the pointer inside the row as the anchor, keeping keyboard focus
// anchored to the control itself. Radix handles collision and dismissal.
type TipPosition = { side: 'right' | 'left'; sideOffset: number; alignOffset: number }
function ItemTip({ children, text, keyboard = false }: TipProps) {
  const pointer = useRef<TipPosition | null>(null)
  // cmdk keeps the actual focus in its search input. The highlighted
  // option can still open the same preview used for pointer and focus.
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<TipPosition | null>(null)
  const remember = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType === 'touch') return
    const box = e.currentTarget.getBoundingClientRect()
    const right = e.clientX + 344 <= window.innerWidth
    pointer.current = {
      side: right ? 'right' : 'left',
      sideOffset: 10 + (right ? e.clientX - box.right : box.left - e.clientX),
      alignOffset: 10 + e.clientY - box.top,
    }
  }
  return (
    <Tooltip.Root
      disableHoverableContent
      delayDuration={180}
      open={keyboard || open}
      onOpenChange={(v) => {
        setOpen(v)
        setPosition(v ? pointer.current : null)
      }}
    >
      <Tooltip.Trigger
        asChild
        onPointerMove={remember}
        onPointerLeave={() => {
          pointer.current = null
        }}
      >
        {children}
      </Tooltip.Trigger>
      {text != null && (
        <Tooltip.Portal>
          <Tooltip.Content
            className="gear-tooltip"
            style={{ pointerEvents: 'none' }}
            side="right"
            sideOffset={7}
            align="start"
            sticky="always"
            collisionPadding={14}
            {...(keyboard ? {} : position)}
          >
            {text}
          </Tooltip.Content>
        </Tooltip.Portal>
      )}
    </Tooltip.Root>
  )
}
export function Help({ text, label = 'About this value' }: { text: ReactNode; label?: string }) {
  return (
    <Tip text={text}>
      <Button size="icon" variant="ghost" className="gear-mini" aria-label={label}>
        <CircleHelp size={15} />
      </Button>
    </Tip>
  )
}
export function Hint({ children }: { children: ReactNode }) {
  return (
    <div className="gear-hint">
      <Info size={15} />
      <div>{children}</div>
    </div>
  )
}
export function Meter({ value, max = 100, label }: { value: number; max?: number; label: string }) {
  const rate = Math.max(0, Math.min(100, max > 0 ? (100 * value) / max : 0))
  return (
    <Progress.Root className="gear-meter" aria-label={label} value={rate}>
      <Progress.Indicator style={{ transform: 'translateX(' + (rate - 100) + '%)' }} />
    </Progress.Root>
  )
}
export function TitleRow({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="gear-between">
      <h2>{children}</h2>
      {right}
    </div>
  )
}
export function StatRows({
  stats,
  empty = 'No active bonuses',
  inline = false,
}: {
  stats: Stats
  empty?: string
  inline?: boolean
}) {
  const active = entries(stats)
  return active.length ? (
    <div className={clsx(inline ? 'gear-stats-inline' : 'gear-stat-rows')}>
      {active.map(([k, v]) => (
        <div key={k}>
          <span>{statNames[k]}</span>
          {k !== 'mermaid' && <b className={v < 0 ? 'gear-negative' : ''}>{amount(k, v)}</b>}
        </div>
      ))}
    </div>
  ) : (
    <small className="muted">{empty}</small>
  )
}
export function ScoreStrip({ s, compact = false }: { s: Summary; compact?: boolean }) {
  return (
    <div className={clsx('gear-score', compact && 'gear-score-compact')}>
      {(
        [
          ['AP', s.ap],
          ['AAP', s.aap],
          ['DP', s.dp],
          ['Gear score', s.score],
        ] as const
      ).map(([name, value]) => (
        <div key={name}>
          <span>{name}</span>
          <b>
            <NumberFlow value={value} locales="en-US" />
          </b>
        </div>
      ))}
    </div>
  )
}
export function ChangeNumber({
  value,
  unit = '',
  digits = 1,
  lower = false,
}: {
  value: number
  unit?: string
  digits?: number
  lower?: boolean
}) {
  const n = Number(value.toFixed(digits))
  const direction = lower ? -n : n
  return (
    <span className={clsx(direction > 0 ? 'gear-positive' : direction < 0 ? 'gear-negative' : 'muted')}>
      {n > 0 ? '+' : ''}
      {n.toLocaleString('en-US')}
      {unit}
    </span>
  )
}
export function PriceNote({ prices }: { prices: Prices }) {
  const { region, error, loading, source, asOf, refresh } = prices
  return (
    <div className="gear-price-note">
      <span>
        {region} · {loading ? 'Fetching quotes…' : source || (!error ? 'No market items' : 'Quotes unavailable')}
        {asOf ? ' · ' + new Date(asOf).toLocaleString() : ''}
        {error && source ? ' · partial' : ''}
      </span>
      <Button
        size="icon"
        className="gear-mini"
        variant="ghost"
        disabled={loading}
        onClick={refresh}
        aria-label="Refresh market prices"
      >
        <RefreshCw size={14} />
      </Button>
    </div>
  )
}
type MenuItem = {
  id?: string
  label: string
  icon?: ReactNode
  to?: string
  action?: () => void
  active?: boolean
  danger?: boolean
  disabled?: boolean
}
export function Menu({
  children,
  items,
  label,
  iconOnly,
  active,
}: {
  children: ReactNode
  items: MenuItem[]
  label: string
  iconOnly?: boolean
  active?: boolean
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <Button
          variant={iconOnly ? 'secondary' : 'ghost'}
          size={iconOnly ? 'icon' : 'sm'}
          aria-label={label}
          className={clsx(active && 'gear-active')}
        >
          {children}
          {!iconOnly && <ChevronDown size={14} />}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="gear-menu" align="end" sideOffset={7} collisionPadding={12}>
          {items.map((i) => {
            const inner = (
              <>
                {i.icon}
                <span>{i.label}</span>
                {i.active && <Check size={15} />}
              </>
            )
            return (
              <DropdownMenu.Item
                key={i.id ?? i.label}
                disabled={i.disabled}
                className={clsx(i.active && 'gear-active', i.danger && 'gear-negative')}
                asChild={!!i.to}
                onSelect={i.action}
              >
                {i.to ? <Link to={i.to}>{inner}</Link> : inner}
              </DropdownMenu.Item>
            )
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
export function CompareSelect({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { library, b } = usePlanner()
  return (
    <Select
      aria-label="Compare with build"
      value={value}
      onChange={onChange}
      options={[
        ...library.builds.filter((o) => o.id !== b.id).map((o) => ({ value: o.id, label: o.name })),
        ...Object.entries(templates)
          .filter(([id]) => id !== 'empty')
          .map(([id, name]) => ({ value: '@' + id, label: 'Example · ' + name })),
      ]}
    />
  )
}
