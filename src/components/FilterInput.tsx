import { useRef } from 'react'
import { Search, X } from 'lucide-react'
import { Input } from './ui'
export function FilterInput({
  value,
  onChange,
  label,
  placeholder,
  autoFocus,
}: {
  value: string
  onChange: (v: string) => void
  label: string
  placeholder?: string
  autoFocus?: boolean
}) {
  const ref = useRef<HTMLInputElement>(null)
  return (
    <div className="cc-filter-input">
      <Search size={17} aria-hidden />
      <Input
        ref={ref}
        aria-label={label}
        autoFocus={autoFocus}
        value={value}
        placeholder={placeholder ?? label}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          aria-label="Clear search"
          onClick={() => {
            onChange('')
            ref.current?.focus()
          }}
        >
          <X size={15} />
        </button>
      )}
    </div>
  )
}
