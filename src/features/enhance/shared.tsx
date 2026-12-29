import { useState, type ReactNode } from 'react'
import { ArrowUpRight, ChevronDown, Minus, Plus } from 'lucide-react'
import { Collapsible, Progress } from 'radix-ui'
import { Button, Input } from '@/components/ui'
import { silver } from '@/lib/format'
import { bounded } from './simulation'

export const guide = (id: number) => 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=' + id
export const patch = (id: number) =>
  'https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=' + id + '&countryType=en-US'
export const caphrasGuide = 'https://www.kr.playblackdesert.com/ko-KR/Wiki?wikiNo=178'

type NumberFieldProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  buttons?: boolean
  hideLabel?: boolean
  ariaLabel?: string
}

export function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 999999,
  step = 1,
  disabled,
  buttons,
  hideLabel,
  ariaLabel,
}: NumberFieldProps) {
  // Keep incomplete entries local. For a minimum of 120, typing "300" should
  // allow "3" and "30" without changing the saved plan to 120 mid-keystroke.
  const [draft, setDraft] = useState<string>()
  function update(n: number) {
    setDraft(undefined)
    const next = bounded(n, max, min)
    if (next !== value) onChange(next)
  }
  return (
    <div className="enh-field">
      {!hideLabel && <span className="enh-label">{label}</span>}
      <div className={'enh-number' + (buttons ? ' enh-stepper' : '')}>
        {buttons && (
          <Button
            aria-label={'Decrease ' + label}
            size="icon"
            disabled={disabled || value <= min}
            onClick={() => update(value - step)}
          >
            <Minus size={15} />
          </Button>
        )}
        <Input
          aria-label={ariaLabel ?? label}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          disabled={disabled}
          value={draft ?? value}
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => {
            if (draft !== undefined) update(Number(draft))
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
          }}
          onChange={(e) => {
            const n = e.currentTarget.valueAsNumber
            if (Number.isInteger(n) && n >= min && n <= max) update(n)
            else setDraft(e.currentTarget.value)
          }}
        />
        {buttons && (
          <Button
            aria-label={'Increase ' + label}
            size="icon"
            disabled={disabled || value >= max}
            onClick={() => update(value + step)}
          >
            <Plus size={15} />
          </Button>
        )}
      </div>
    </div>
  )
}

export function Metric({
  name,
  children,
  detail,
  accent = false,
}: {
  name: string
  children: ReactNode
  detail?: ReactNode
  accent?: boolean
}) {
  return (
    <div className={'enh-metric' + (accent ? ' enh-highlight' : '')}>
      <span>{name}</span>
      <strong>{children}</strong>
      {detail != null && <small>{detail}</small>}
    </div>
  )
}

export function Figure({ n, compact = true, partial }: { n?: number; compact?: boolean; partial?: boolean }) {
  return (
    <span
      className="enh-money"
      title={n == null ? 'No price' : silver(n) + ' silver' + (partial ? ' • partial price' : '')}
    >
      {n == null ? '—' : silver(n, compact)}
      {partial && n != null ? '*' : ''}
    </span>
  )
}

export function Bar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <Progress.Root className="enh-bar" aria-label={label} value={value} max={max}>
      <Progress.Indicator style={{ width: Math.max(0, Math.min(100, max ? (value / max) * 100 : 0)) + '%' }} />
    </Progress.Root>
  )
}

export function More({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Collapsible.Root className="enh-more">
      <Collapsible.Trigger asChild>
        <Button variant="ghost" size="sm">
          {title}
          <ChevronDown size={15} />
        </Button>
      </Collapsible.Trigger>
      <Collapsible.Content className="enh-more-body">{children}</Collapsible.Content>
    </Collapsible.Root>
  )
}

export function Source({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className="enh-source" href={href} target="_blank" rel="noopener noreferrer">
      {children}
      <ArrowUpRight size={13} aria-hidden />
    </a>
  )
}

export function Notes({ children }: { children: ReactNode }) {
  return <div className="enh-notes">{children}</div>
}

export const percent = (n: number, digits = 4) => n.toLocaleString('en-US', { maximumFractionDigits: digits }) + '%'
export function cumulativeText(row: { chance: number; cumulative: number }) {
  if (row.chance !== 100 && row.cumulative > 99.999) return '>99.999%'
  return percent(row.cumulative, row.cumulative < 1 ? 4 : 3)
}
export const delta = (n: number, unit = '') =>
  (n > 0 ? '+' : '') + n.toLocaleString('en-US', { maximumFractionDigits: 3 }) + unit
