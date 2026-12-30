import {
  forwardRef,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type CSSProperties,
  type ReactElement,
  type ReactNode,
} from 'react'
import { Checkbox, Collapsible, Dialog, DropdownMenu, Select, Tooltip } from 'radix-ui'
import clsx from 'clsx'
import { FaCheck, FaChevronDown, FaChevronLeft, FaChevronRight, FaEllipsisVertical, FaXmark } from 'react-icons/fa6'
import { HiSparkles } from 'react-icons/hi2'
import { Button, Input } from '@/components/ui'
import { emblem, levelLabels, type TrackerDrop } from './locations'

export const Action = forwardRef<
  HTMLButtonElement,
  ComponentProps<typeof Button> & {
    tone?: 'green' | 'blue' | 'red' | 'light' | 'quiet' | 'purple'
    square?: boolean
    small?: boolean
  }
>(function Action({ className, tone, square, small, ...props }, ref) {
  return (
    <Button
      ref={ref}
      variant={tone === 'green' ? 'primary' : tone === 'red' ? 'danger' : tone === 'quiet' ? 'ghost' : 'secondary'}
      size={small ? 'sm' : square ? 'icon' : 'md'}
      {...props}
      className={clsx('gt-action', tone && 'is-' + tone, square && 'is-square', small && 'is-small', className)}
    />
  )
})
export function NewBadge() {
  return (
    <span className="gt-new">
      <HiSparkles size={11} />
      NEW
    </span>
  )
}
export function Tip({
  children,
  text,
  side = 'top',
}: {
  children: ReactElement
  text: ReactNode
  side?: 'top' | 'bottom' | 'left' | 'right'
}) {
  if (!text) return children
  return (
    <Tooltip.Root delayDuration={270}>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="gt-skin gt-tip" side={side} sideOffset={7} collisionPadding={10}>
          {text}
          <Tooltip.Arrow width={12} height={6} />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  )
}
export function Sheet({
  title,
  children,
  close,
  icon,
  className,
  hideTitle,
  actions,
  overlay,
  initialFocus,
  description,
}: {
  title: string
  children: ReactNode
  close: () => void
  icon?: ReactNode
  className?: string
  hideTitle?: boolean
  actions?: ReactNode
  overlay?: string
  initialFocus?: boolean
  description?: string
}) {
  const lastFocus = useRef<HTMLElement | null>(
    typeof document !== 'undefined' && document.activeElement instanceof HTMLElement ? document.activeElement : null,
  )
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className={clsx('gt-skin gt-overlay', overlay)}>
          <Dialog.Content
            className={clsx('gt-sheet', className)}
            onOpenAutoFocus={(e) => {
              e.preventDefault()
              const root = e.currentTarget as HTMLElement
              const field = initialFocus
                ? root?.querySelector<HTMLElement>('input:not(:disabled), textarea:not(:disabled)')
                : null
              ;(field ?? root)?.focus({ preventScroll: true })
            }}
            onCloseAutoFocus={(e) => {
              if (lastFocus.current?.isConnected) {
                e.preventDefault()
                lastFocus.current.focus({ preventScroll: true })
              }
            }}
            {...(!description ? { 'aria-describedby': undefined } : {})}
          >
            <Dialog.Close asChild>
              <Button variant="ghost" aria-label="Close" className="gt-dismiss">
                <FaXmark />
              </Button>
            </Dialog.Close>
            <div className={hideTitle ? 'gt-sr' : 'gt-sheet-title'}>
              {icon}
              <Dialog.Title>{title}</Dialog.Title>
              {actions}
            </div>
            {description && <Dialog.Description className="gt-sheet-description">{description}</Dialog.Description>}
            {children}
          </Dialog.Content>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Section({
  title,
  children,
  initial = false,
  actions,
  disabled = false,
  className,
}: {
  title: ReactNode
  children: ReactNode
  initial?: boolean
  actions?: ReactNode
  disabled?: boolean
  className?: string
}) {
  return (
    <Collapsible.Root className={clsx('gt-fold', className)} defaultOpen={initial} disabled={disabled}>
      <div className="gt-fold-top">
        <Collapsible.Trigger className="gt-fold-title">
          {title}
          <FaChevronDown size={14} />
        </Collapsible.Trigger>
        {actions}
      </div>
      <Collapsible.Content className="gt-fold-body">{children}</Collapsible.Content>
    </Collapsible.Root>
  )
}
export function Tick({
  value,
  onChange,
  label,
  disabled = false,
}: {
  value: boolean | 'indeterminate'
  onChange: (b: boolean) => void
  label: string
  disabled?: boolean
}) {
  return (
    <Checkbox.Root
      aria-label={label}
      className="gt-check"
      checked={value}
      onCheckedChange={(v) => onChange(!!v)}
      disabled={disabled}
    >
      <Checkbox.Indicator forceMount>{value === 'indeterminate' ? '−' : <FaCheck size={16} />}</Checkbox.Indicator>
    </Checkbox.Root>
  )
}
export function Choice({
  label,
  value,
  options,
  onChange,
  className,
  disabled,
}: {
  label: string
  value: string
  options: readonly (string | { value: string; label: ReactNode; disabled?: boolean; search?: string })[]
  onChange: (value: string) => void
  className?: string
  disabled?: boolean
}) {
  return (
    <Select.Root
      value={value || '__empty'}
      onValueChange={(v) => onChange(v === '__empty' ? '' : v)}
      disabled={disabled}
    >
      <Select.Trigger className={clsx('ui-select gt-choice', className)} aria-label={label}>
        <Select.Value />
        <Select.Icon asChild>
          <FaChevronDown size={13} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={4} collisionPadding={8} className="gt-skin gt-choices">
          <Select.Viewport>
            {options.map((opt) => {
              const row = typeof opt === 'string' ? { value: opt, label: opt } : opt
              return (
                <Select.Item
                  key={row.value}
                  value={row.value || '__empty'}
                  textValue={row.search || row.value || undefined}
                  disabled={row.disabled}
                  className="gt-option"
                >
                  <Select.ItemText>{row.label}</Select.ItemText>
                  <Select.ItemIndicator>
                    <FaCheck size={12} />
                  </Select.ItemIndicator>
                </Select.Item>
              )
            })}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  )
}
export function FigureInput({
  value,
  onChange,
  label,
  min = 0,
  max = 100000000,
  fraction = false,
  zero = false,
  placeholder = '0',
  className,
  suffix,
  ...props
}: Omit<ComponentProps<typeof Input>, 'value' | 'onChange' | 'min' | 'max' | 'size' | 'label'> & {
  value: number
  onChange: (v: number) => void
  label: string
  min?: number
  max?: number
  fraction?: boolean
  zero?: boolean
  suffix?: ReactNode
}) {
  const [raw, setRaw] = useState<{ n: number; input: string }>()
  function change(text: string) {
    const input = text.replace(/[ ,_]/g, '')
    if (
      !(fraction ? /^-?\d*(\.\d*)?$/ : /^-?\d*$/).test(input) ||
      (!input.startsWith('-') && input.length > 17) ||
      (min >= 0 && input.startsWith('-'))
    )
      return
    const n = Number(input) || 0
    setRaw({ n, input })
    onChange(n)
  }
  const invalid = !Number.isFinite(value) || value < min || value > max
  return (
    <span className={clsx('gt-figure', className)} data-invalid={invalid || undefined}>
      <Input
        type="text"
        inputMode={fraction ? 'decimal' : 'numeric'}
        placeholder={placeholder}
        aria-label={label}
        aria-invalid={invalid || undefined}
        autoComplete="off"
        {...props}
        value={raw?.n === value ? raw.input : value || zero ? String(value) : ''}
        onFocus={(e) => {
          e.target.select()
          props.onFocus?.(e)
        }}
        onChange={(e) => change(e.currentTarget.value)}
        onBlur={(e) => {
          setRaw(undefined)
          props.onBlur?.(e)
        }}
      />
      {suffix && <span>{suffix}</span>}
    </span>
  )
}
export function ItemArt({
  item,
  size = 32,
  round = false,
  tip = true,
  alt = '',
  style,
}: {
  item: TrackerDrop
  size?: number
  round?: boolean
  tip?: boolean
  alt?: string
  style?: CSSProperties
}) {
  const icon = (
    <span className={clsx('gt-art', round && 'gt-round')} style={{ width: size, height: size, ...style }}>
      {item.image ? <img src={item.image} alt={alt} loading="lazy" /> : <span aria-label={item.name}>?</span>}
      {item.level > 0 && <b>{levelLabels[item.level]}</b>}
    </span>
  )
  return tip ? <Tip text={item.name}>{icon}</Tip> : icon
}
export function ClassArt({ name, size = 22 }: { name: string; size?: number }) {
  const src = emblem(name)
  return src ? (
    <img style={{ width: size, height: size }} className="gt-emblem" src={src} alt={name} />
  ) : (
    <span style={{ width: size, height: size }} className="gt-emblem" aria-hidden />
  )
}
export function RowMenu({
  children,
  label = 'Session actions',
  trigger,
}: {
  children: ReactNode
  label?: string
  trigger?: ReactElement
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        {trigger ?? (
          <Action small square aria-label={label}>
            <FaEllipsisVertical />
          </Action>
        )}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="gt-skin gt-menu" align="end" sideOffset={4} collisionPadding={8}>
          {children}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
export const MenuItem = DropdownMenu.Item
export function Pager({
  page,
  count,
  limit,
  onLimit,
  onPage,
  options = ['10', '15', '25', '50', '100'],
}: {
  page: number
  count: number
  limit: number
  onLimit: (n: number) => void
  onPage: (i: number) => void
  options?: string[]
}) {
  const pages = Math.max(1, Math.ceil(count / limit)),
    current = Math.min(page, pages)
  useEffect(() => {
    if (page !== current) onPage(current)
  }, [current, page, onPage])
  return (
    <div className="gt-pager">
      <Choice
        value={String(limit)}
        options={options}
        onChange={(v) => {
          onLimit(+v)
          onPage(1)
        }}
        label="Rows per page"
      />
      <nav aria-label="Pagination">
        {pages > 1 && (
          <Action square disabled={current === 1} onClick={() => onPage(current - 1)} aria-label="Previous page">
            <FaChevronLeft />
          </Action>
        )}
        {Array.from(
          new Set([
            1,
            ...Array.from({ length: 5 }, (_, i) => current + i - 2).filter((n) => n > 1 && n < pages),
            pages,
          ]),
        ).map((n, i, arr) => (
          <span key={n}>
            {i > 0 && n - arr[i - 1] > 1 && <span>…</span>}
            <Action
              square
              tone={current === n ? 'red' : undefined}
              aria-current={current === n ? 'page' : undefined}
              onClick={() => onPage(n)}
            >
              {n}
            </Action>
          </span>
        ))}
        {pages > 1 && (
          <Action square disabled={current === pages} onClick={() => onPage(current + 1)} aria-label="Next page">
            <FaChevronRight />
          </Action>
        )}
      </nav>
    </div>
  )
}
