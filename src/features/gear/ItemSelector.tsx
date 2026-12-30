import { useRef, useState, type ReactNode } from 'react'
import { Command, useCommandState } from 'cmdk'
import { Popover } from 'radix-ui'
import { Check, ChevronDown, ChevronUp, Plus, X } from 'lucide-react'
import clsx from 'clsx'
import { Button } from '@/components/ui'
import { gearItemUrl } from './itemArtwork'
import { Tip } from './shared'
import { matches } from './stats'
import { useBuilderViewport } from './plannerViewport'

export interface ItemChoice {
  key: string
  name: string
  icon?: number
  image?: string
  tooltip?: ReactNode
  grade?: number
  subtitle?: string
  keywords?: string
  disabled?: boolean
  value?: string
}
interface Props {
  label: string
  options: ItemChoice[]
  current?: ItemChoice
  onChange: (value: string) => void
  onRemove?: () => void
  autoOpen?: boolean
  small?: boolean
  artwork?: ReactNode
  emptyText?: string
  className?: string
  onHover?: (value: string) => void
}
function ChoicePreview({ row, keyboard, children }: { row: ItemChoice; keyboard: boolean; children: ReactNode }) {
  const highlighted = useCommandState((state) => keyboard && state.value === row.key)
  return (
    <Tip item text={row.tooltip} keyboard={highlighted}>
      <div>{children}</div>
    </Tip>
  )
}
export function ItemSelector({
  options,
  current,
  label,
  onChange,
  onRemove,
  autoOpen = false,
  artwork,
  small,
  emptyText = 'None',
  className,
  onHover,
}: Props) {
  // The phone's Edit tab returns to the editor. Only choosing an empty
  // wheel slot explicitly requests its item picker.
  const { view, fromSlot } = useBuilderViewport()
  const [open, setOpen] = useState(autoOpen && (!view || !!fromSlot))
  const [search, query] = useState('')
  const [keyboard, setKeyboard] = useState(false)
  const manual = useRef(false)
  const changeOpen = (v: boolean) => {
    if (v) manual.current = true
    setKeyboard(false)
    setOpen(v)
    query('')
    if (!v) onHover?.('')
  }
  const pick = (key: string) => {
    changeOpen(false)
    onChange(key)
  }
  const filtered = search.trim()
    ? options.filter((item) => matches(search, item.name, item.keywords, item.subtitle))
    : options
  return (
    <div className={clsx('gp-select-row', small && 'gp-small-row', className)}>
      {current?.tooltip && artwork ? (
        <Tip item text={current.tooltip}>
          <span className="gp-current-art">{artwork}</span>
        </Tip>
      ) : (
        artwork
      )}
      <Popover.Root open={open} onOpenChange={changeOpen}>
        <Popover.Trigger asChild>
          <Button
            className="gp-select-trigger"
            aria-label={label}
            data-grade={current?.grade}
            variant="ghost"
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' && !open) {
                e.preventDefault()
                changeOpen(true)
              }
            }}
          >
            <span>
              <b>{current?.name ?? emptyText}</b>
              {current?.subtitle && <small>{current.subtitle}</small>}
            </span>
            <ChevronUp size={17} aria-hidden />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className={clsx('gp-select-content', small && 'gp-small-content')}
            align="start"
            side="bottom"
            sideOffset={small ? -40 : -48}
            collisionPadding={10}
            aria-label={label + ' choices'}
            onOpenAutoFocus={(e) => {
              if (
                !manual.current &&
                (window.matchMedia('(pointer:coarse)').matches || document.querySelector('.ui-modal'))
              )
                e.preventDefault()
            }}
          >
            <Command
              label={label}
              shouldFilter={false}
              loop
              onKeyDownCapture={(e) => {
                if (e.key === 'Escape') {
                  e.preventDefault()
                  e.stopPropagation()
                  changeOpen(false)
                  return
                }
                if (e.key === 'Tab' || e.key === 'Enter') return
                e.currentTarget.dataset.keyboard = 'true'
                setKeyboard(['ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key))
              }}
              onPointerMoveCapture={(e) => {
                delete e.currentTarget.dataset.keyboard
                if (keyboard) setKeyboard(false)
              }}
            >
              <div className="gp-select-input" data-grade={current?.grade}>
                <Command.Input
                  autoComplete="off"
                  placeholder={current?.name ?? emptyText}
                  aria-label={'Search ' + label.toLowerCase()}
                  value={search}
                  onValueChange={query}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={search ? 'Clear search' : 'Close list'}
                  onClick={() => (search ? query('') : changeOpen(false))}
                >
                  {search ? <X size={15} /> : <ChevronDown size={17} />}
                </Button>
              </div>
              <Command.List aria-label={label + ' options'} onMouseLeave={() => onHover?.('')}>
                <Command.Empty>No matches</Command.Empty>
                {filtered.map((row) => {
                  const el = (
                    <Command.Item
                      key={row.key}
                      value={row.key}
                      disabled={row.disabled}
                      data-grade={row.grade}
                      data-equipped={current?.key === row.key}
                      onPointerEnter={() => onHover?.(row.key)}
                      onSelect={() => pick(row.key)}
                    >
                      {row.image || row.icon ? (
                        <img
                          width={28}
                          height={28}
                          draggable={false}
                          src={row.image ?? gearItemUrl(row.icon!)}
                          alt=""
                        />
                      ) : row.key === 'custom' ? (
                        <Plus size={18} />
                      ) : (
                        <span className="gp-no-icon" />
                      )}
                      <span>{row.name}</span>
                      {row.value && <small>{row.value}</small>}
                      {current?.key === row.key && <Check size={14} />}
                    </Command.Item>
                  )
                  return row.tooltip ? (
                    <ChoicePreview key={row.key} row={row} keyboard={keyboard}>
                      {el}
                    </ChoicePreview>
                  ) : (
                    el
                  )
                })}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      {onRemove && (
        <Button
          aria-label={'Remove ' + label.toLowerCase()}
          variant="ghost"
          disabled={!current}
          className="gp-select-clear"
          onClick={() => {
            changeOpen(false)
            onRemove()
          }}
        >
          <X size={small ? 16 : 21} />
        </Button>
      )}
    </div>
  )
}
