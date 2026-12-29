import { useId, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Popover, Progress } from 'radix-ui'
import { Command } from 'cmdk'
import { Check, ChevronDown, ExternalLink, MapPin, Plus, RefreshCw, Search, Swords, Timer } from 'lucide-react'
import { Button, Input, Select, Tabs } from '@/components/ui'
import { classImage, classNames } from '@/lib/classes'
import { silver } from '@/lib/format'
import { source } from './catalog'
import { useGrind, type useSamples } from './state'

export const tracker = '/grind-tracker'
export function options(names: readonly string[], all?: string) {
  return [...(all ? [{ value: '', label: all }] : []), ...names.map((n) => ({ label: n, value: n }))]
}
export const unique = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a, b) => a.localeCompare(b))
export const percent = (n: number, digits = 2) => n.toLocaleString('en-US', { maximumFractionDigits: digits }) + '%'
export function dateLabel(at: number, withTime = false) {
  return new Date(at).toLocaleString('en-GB', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  })
}
export function Amount({
  n,
  compact = true,
  highlight = false,
}: {
  n: number
  compact?: boolean
  highlight?: boolean
}) {
  return (
    <span className={n < 0 ? 'gr-loss' : highlight ? 'gr-gold' : ''} title={silver(n) + ' silver'}>
      {silver(n, compact)}
    </span>
  )
}
export function Meter({ fraction, label }: { fraction: number; label: string }) {
  const value = Math.min(100, Math.max(0, fraction * 100))
  return (
    <Progress.Root className="gr-meter" value={value} aria-label={label}>
      <Progress.Indicator style={{ transform: 'translateX(' + (value - 100) + '%)' }} />
    </Progress.Root>
  )
}
export function Field({
  label,
  value,
  onChange,
  min = 0,
  max,
  step = 1,
  placeholder = '0',
  aria,
  required = false,
  disabled = false,
}: {
  label?: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number | 'any'
  placeholder?: string
  aria?: string
  required?: boolean
  disabled?: boolean
}) {
  const [draft, setDraft] = useState<{ n: number; raw: string } | null>(null)
  return (
    <Input
      label={label}
      aria-label={aria ?? label}
      type="number"
      inputMode={step === 1 ? 'numeric' : 'decimal'}
      placeholder={placeholder}
      min={min}
      max={max}
      step={step}
      disabled={disabled}
      required={required}
      value={draft?.n === value ? draft.raw : value === 0 && !required ? '' : value}
      onBlur={() => setDraft(null)}
      onChange={(event) => {
        const n = event.currentTarget.valueAsNumber || 0
        setDraft({ n, raw: event.currentTarget.value })
        onChange(n)
      }}
    />
  )
}
export function Portrait({ name, size = 32 }: { name: string; size?: number }) {
  return classNames.includes(name) ? (
    <img
      src={classImage(name)}
      loading="lazy"
      decoding="async"
      alt=""
      width={size}
      height={size}
      className="gr-portrait"
    />
  ) : (
    <span className="gr-portrait gr-no-class" style={{ width: size, height: size }}>
      <Swords size={Math.round(size * 0.5)} />
    </span>
  )
}

export function Choice({
  label,
  placeholder,
  value,
  items,
  onChange,
  custom = false,
  icon,
  details,
}: {
  label: string
  placeholder: string
  value: string
  items: string[]
  onChange: (v: string) => void
  custom?: boolean
  icon?: ReactNode
  details?: (s: string) => ReactNode
}) {
  const [open, setOpen] = useState(false),
    [query, setQuery] = useState('')
  const id = useId()
  const choose = (v: string) => {
    onChange(v)
    setOpen(false)
    setQuery('')
  }
  const text = query.trim().slice(0, 90)
  const matches = items.filter((v) => v.toLowerCase().includes(text.toLowerCase()))
  const canCreate = custom && text && !items.some((v) => v.toLowerCase() === text.toLowerCase())
  return (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      <Popover.Root
        open={open}
        onOpenChange={(state) => {
          setOpen(state)
          setQuery('')
        }}
      >
        <Popover.Trigger asChild>
          <Button id={id} className="gr-picker-button" aria-label={label + ': ' + (value || placeholder)}>
            {icon ?? <MapPin size={16} />}
            <span>{value || placeholder}</span>
            <ChevronDown size={16} />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            sideOffset={5}
            collisionPadding={12}
            align="start"
            className="gr-options"
            onKeyDown={(e) => {
              if (e.key === 'Enter') e.preventDefault()
            }}
          >
            <Command label={label} shouldFilter={false} loop>
              <div className="gr-command-input">
                <Search size={16} />
                <Command.Input
                  value={query}
                  onValueChange={setQuery}
                  maxLength={90}
                  placeholder={custom ? 'Find or create…' : 'Search…'}
                />
              </div>
              <Command.List>
                <Command.Empty>No matches</Command.Empty>
                {matches.map((item) => (
                  <Command.Item key={item} value={item} onSelect={() => choose(item)}>
                    <span>{item}</span>
                    {details?.(item)}
                    {item === value && <Check size={16} />}
                  </Command.Item>
                ))}
                {canCreate && (
                  <Command.Item value={text} onSelect={() => choose(text)}>
                    <Plus size={15} />
                    Use “{text}”
                  </Command.Item>
                )}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  )
}
export function TimerLink() {
  return (
    <Button asChild>
      <Link to="/grind-timer">
        <Timer size={16} />
        Grind timer
      </Link>
    </Button>
  )
}
export function AddSession({ onClick, children = 'Log session' }: { onClick?: () => void; children?: ReactNode }) {
  const { edit } = useGrind()
  return (
    <Button variant="primary" onClick={onClick ?? (() => edit())}>
      <Plus size={17} />
      {children}
    </Button>
  )
}
export function Reference({ citation, children }: { citation: number; children?: ReactNode }) {
  const ref = source(citation)
  return (
    <a className="gr-reference" href={ref.url} target="_blank" rel="noreferrer">
      {children ?? 'Pearl Abyss · ' + ref.date} <ExternalLink size={12} />
    </a>
  )
}
export function SourceChoice({ query }: { query: ReturnType<typeof useSamples> }) {
  const { region } = useGrind()
  return (
    <Tabs
      aria-label="Data source"
      value={query.dataSource}
      onChange={(v) => query.setDataSource(v === 'league' ? 'league' : 'personal')}
      options={[
        { value: 'personal', label: 'My sessions' },
        { value: 'league', label: region + ' league' },
      ]}
    />
  )
}
export function SourceNote({ query }: { query: ReturnType<typeof useSamples> }) {
  const { region } = useGrind()
  const { board } = query
  return (
    <div className="gr-caption row">
      {query.dataSource === 'personal' ? (
        <span>Only your {region} sessions are included.</span>
      ) : (
        <>
          <span role="status">
            {board.loading
              ? 'Loading reports…'
              : (board.error ??
                'Based on ' +
                  board.entries.length +
                  ' self-reported ' +
                  region +
                  ' runs. Up to 500 recent posts, grouped by posting date.' +
                  (board.omitted ? ' ' + board.omitted + ' invalid or duplicate posts omitted.' : ''))}
          </span>
          <Button size="sm" variant="ghost" loading={board.loading} onClick={board.refresh}>
            <RefreshCw size={13} />
            Refresh
          </Button>
        </>
      )}
    </div>
  )
}
export function Period({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <Select
      aria-label="Date range"
      value={value}
      onChange={onChange}
      options={[
        { value: '0', label: 'All time' },
        { value: '7', label: 'Last 7 days' },
        { value: '30', label: 'Last 30 days' },
        { value: '90', label: 'Last 90 days' },
      ]}
    />
  )
}
