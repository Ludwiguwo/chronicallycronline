import { gearItemUrl } from '@/features/gear/itemArtwork'
import {
  forwardRef,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from 'react'
import {
  Checkbox as RadixCheck,
  Dialog,
  Select as RadixSelect,
  Slot,
  Switch as RadixSwitch,
  Tabs as RadixTabs,
} from 'radix-ui'
import { Check as CheckIcon, ChevronDown, ChevronUp, Gem, LoaderCircle, X } from 'lucide-react'
import clsx from 'clsx'
import { useNavigationLanguage } from '@/lib/navigation'

type Child = { children?: ReactNode; className?: string }
export function PageTitle({
  title,
  description,
  actions,
  children,
  className,
}: Child & { title: string; description?: ReactNode; actions?: ReactNode }) {
  const { t } = useNavigationLanguage()
  return (
    <div className={clsx('ui-page-title', className)}>
      <div>
        <h1>{t(title)}</h1>
        {description && <div className="ui-page-description">{description}</div>}
      </div>
      {(actions || children) && (
        <div className="row">
          {actions}
          {children}
        </div>
      )}
    </div>
  )
}
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md' | 'icon'
  loading?: boolean
  asChild?: boolean
}
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, asChild, disabled, className, children, type, ...props },
  ref,
) {
  const Tag = asChild ? Slot.Root : 'button'
  return (
    <Tag
      type={asChild ? undefined : (type ?? 'button')}
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
      className={clsx('ui-btn', 'ui-btn-' + variant, 'ui-btn-' + size, className)}
    >
      {asChild ? (
        children
      ) : (
        <>
          {loading && <LoaderCircle aria-hidden size={16} className="ui-spin" />}
          {children}
        </>
      )}
    </Tag>
  )
})
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { label?: string }>(
  function Input({ label, className, id, ...props }, ref) {
    const uid = useId()
    const input = <input {...props} id={id ?? uid} ref={ref} className={clsx('ui-input', className)} />
    return !label ? (
      input
    ) : (
      <label className="ui-field" htmlFor={id ?? uid}>
        <span>{label}</span>
        {input}
      </label>
    )
  },
)
type Option<T = string> = { value: string; label: T; disabled?: boolean }
type Choice = {
  value: string
  onChange: (value: string) => void
  options: Option[]
  placeholder?: string
  label?: string
  className?: string
  disabled?: boolean
  'aria-label'?: string
}
export function Select({
  value,
  onChange,
  options,
  placeholder,
  label,
  className,
  disabled,
  'aria-label': ariaLabel,
}: Choice) {
  const id = useId()
  const empty = '__cc_empty_' + id
  const select = (
    <RadixSelect.Root
      value={value === '' && options.some((o) => o.value === '') ? empty : value}
      disabled={disabled}
      onValueChange={(v) => onChange(v === empty ? '' : v)}
    >
      <RadixSelect.Trigger
        aria-label={ariaLabel ?? label ?? placeholder}
        id={id}
        className={clsx('ui-select', className)}
      >
        <RadixSelect.Value placeholder={placeholder ?? 'Select'} />
        <RadixSelect.Icon asChild>
          <ChevronDown size={16} />
        </RadixSelect.Icon>
      </RadixSelect.Trigger>
      <RadixSelect.Portal>
        <RadixSelect.Content className="ui-select-menu" position="popper" sideOffset={5} collisionPadding={10}>
          <RadixSelect.ScrollUpButton className="ui-select-scroll">
            <ChevronUp size={14} />
          </RadixSelect.ScrollUpButton>
          <RadixSelect.Viewport className="ui-select-viewport">
            {options.map((o) => (
              <RadixSelect.Item
                key={o.value}
                value={o.value || empty}
                disabled={o.disabled}
                className="ui-select-option"
                textValue={o.label}
              >
                <RadixSelect.ItemText>{o.label}</RadixSelect.ItemText>
                <RadixSelect.ItemIndicator>
                  <CheckIcon size={15} />
                </RadixSelect.ItemIndicator>
              </RadixSelect.Item>
            ))}
          </RadixSelect.Viewport>
          <RadixSelect.ScrollDownButton className="ui-select-scroll">
            <ChevronDown size={14} />
          </RadixSelect.ScrollDownButton>
        </RadixSelect.Content>
      </RadixSelect.Portal>
    </RadixSelect.Root>
  )
  return label ? (
    <div className="ui-field">
      <label htmlFor={id}>{label}</label>
      {select}
    </div>
  ) : (
    select
  )
}
type ToggleProps = {
  checked: boolean
  onChange: (value: boolean) => void
  label?: ReactNode
  disabled?: boolean
  'aria-label'?: string
  className?: string
}
export function Check({ checked, onChange, label, disabled, className, 'aria-label': ariaLabel }: ToggleProps) {
  const id = useId()
  return (
    <label htmlFor={id} className={clsx('ui-toggle', className)}>
      <RadixCheck.Root
        id={id}
        disabled={disabled}
        checked={checked}
        aria-label={ariaLabel}
        onCheckedChange={(v) => onChange(v === true)}
        className="ui-checkbox"
      >
        <RadixCheck.Indicator>
          <CheckIcon size={14} strokeWidth={3} />
        </RadixCheck.Indicator>
      </RadixCheck.Root>
      {label}
    </label>
  )
}
export function Switch({ checked, onChange, label, disabled, className, 'aria-label': ariaLabel }: ToggleProps) {
  const id = useId()
  return (
    <label htmlFor={id} className={clsx('ui-toggle', className)}>
      <RadixSwitch.Root
        checked={checked}
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        onCheckedChange={onChange}
        className="ui-switch"
      >
        <RadixSwitch.Thumb className="ui-switch-thumb" />
      </RadixSwitch.Root>
      {label}
    </label>
  )
}
export function Modal({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: Child & { open: boolean; onOpenChange: (open: boolean) => void; title: string; description?: ReactNode }) {
  const content = useRef<HTMLDivElement>(null)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-overlay" />
        <Dialog.Content
          ref={content}
          onEscapeKeyDown={(event) => {
            // Radix handles Escape in capture, before a nested drag sensor can cancel the move.
            if (content.current?.querySelector('[data-dragging="true"]')) event.preventDefault()
          }}
          className={clsx('ui-modal', className)}
          {...(!description ? { 'aria-describedby': undefined } : {})}
        >
          <header className="ui-modal-head">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label="Close">
                <X size={20} />
              </Button>
            </Dialog.Close>
          </header>
          {description && (
            <Dialog.Description className="ui-modal-description" asChild>
              <div>{description}</div>
            </Dialog.Description>
          )}
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
export function Tabs({
  value,
  onChange,
  options,
  className,
  'aria-label': ariaLabel,
}: Omit<Choice, 'options'> & { options: Option<ReactNode>[] }) {
  return (
    <RadixTabs.Root value={value} onValueChange={onChange} className={clsx('ui-tabs', className)}>
      <RadixTabs.List className="ui-tab-list" aria-label={ariaLabel ?? 'Sections'}>
        {options.map((opt) => (
          <RadixTabs.Trigger key={opt.value} className="ui-tab" value={opt.value} disabled={opt.disabled}>
            {opt.label}
          </RadixTabs.Trigger>
        ))}
      </RadixTabs.List>
    </RadixTabs.Root>
  )
}
export function Empty({ title, description, children, className }: Child & { title: string; description?: ReactNode }) {
  return (
    <div className={clsx('ui-empty', className)}>
      <h3>{title}</h3>
      {description && <div className="muted">{description}</div>}
      {children}
    </div>
  )
}
export function ItemIcon({
  id,
  name = '',
  size = 36,
  className,
}: {
  id: number | string
  name?: string
  size?: number
  className?: string
}) {
  const [unavailable, fail] = useState<number | string | null>(null)
  const valid = /^\d{1,9}$/.test(String(id)) && Number(id) > 0
  return (
    <span className={clsx('ui-item', className)} style={{ width: size, height: size }} title={name}>
      {valid && unavailable !== id ? (
        <img
          src={gearItemUrl(Number(id))}
          width={size}
          height={size}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => fail(id)}
        />
      ) : (
        <Gem aria-hidden={name ? undefined : true} aria-label={name || undefined} size={size * 0.6} />
      )}
    </span>
  )
}
