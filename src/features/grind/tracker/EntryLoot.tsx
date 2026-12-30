import { useRef, useState, type KeyboardEvent } from 'react'
import {
  FaArrowTurnDown,
  FaChevronRight,
  FaChevronLeft,
  FaCheck,
  FaXmark,
  FaPenToSquare,
  FaPlus,
  FaRotateLeft,
  FaEllipsis,
  FaTriangleExclamation,
} from 'react-icons/fa6'
import { toast } from 'sonner'
import { channels, itemProceeds, type Session, type Loot } from '../session'
import { type TrackerDrop, type TrackerSpot } from './locations'
import { Action, Choice, FigureInput, ItemArt, Section, Sheet, Tick, Tip } from './controls'
import { type EntryLine, lineFor } from './entry'
import { type PriceContext } from './usePrices'
import { PriceDialog } from './PriceDialog'
import { DropDialog } from './DropSearch'
import { number } from './stats'
import { buffImage } from './rate'

export type EntryLines = {
  lines: EntryLine[]
  spot: TrackerSpot
  prices: PriceContext
  run: Session
  updateLine: (line: EntryLine, patch: Partial<EntryLine>) => void
  expanded: boolean
  expand: () => void
  addLine: (drop: TrackerDrop) => void
  removeLine: (line: EntryLine) => void
}
export function QuantityRow({
  lines,
  spot,
  prices,
  run,
  updateLine,
  expanded,
  expand,
  addLine,
  patch,
}: { patch: (fields: Partial<Session>) => void } & EntryLines) {
  const [adding, add] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const [wrap, setWrap] = useState(false)
  const agris = run.tracker?.agrisOn ?? run.agris > 0
  const hasAgris = spot.mode === 'pve' || spot.mode === 'life'
  const life = spot.mode === 'life'
  const canExpand = spot.drops.length !== spot.expanded.length
  const hours = Math.floor(run.seconds / 3600),
    mins = Math.floor(run.seconds / 60) % 60,
    remaining = run.seconds % 60
  function nextInput(e: KeyboardEvent<HTMLInputElement>) {
    if (!['Enter', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return
    const target = e.currentTarget
    if (
      (e.key === 'ArrowRight' && target.selectionEnd !== target.value.length) ||
      (e.key === 'ArrowLeft' && target.selectionStart !== 0)
    )
      return
    const inputs = Array.from(bar.current?.querySelectorAll('input:not(:disabled)') ?? [])
    const next = inputs[inputs.indexOf(target) + (e.key === 'ArrowLeft' ? -1 : 1)]
    if (next instanceof HTMLInputElement) {
      e.preventDefault()
      next.focus()
      next.select()
    }
  }
  function paste(text: string, line: EntryLine) {
    const values = text
      .trim()
      .split(/[\t\n; ]+/)
      .map((v) => v.replaceAll(',', ''))
    if (values.length < 2 || values.some((v) => !/^\d+$/.test(v) || +v > 1e8)) return false
    const offset = lines.indexOf(line)
    if (values.length > lines.length - offset) {
      toast.error('More quantities than visible items. Expand the item list first.')
      return true
    }
    values.forEach((v, i) => updateLine(lines[i + offset], { quantity: +v }))
    return true
  }
  const extra = (label: string, value: number, onChange: (v: number) => void, max: number, suffix?: string) => (
    <div className="gt-loot-cell gt-extra-qty" key={label}>
      <div>{label}</div>
      <FigureInput label={label} suffix={suffix} value={value} onChange={onChange} max={max} onKeyDown={nextInput} />
    </div>
  )
  return (
    <div className="gt-qty-panel">
      <div className="gt-qty-bar" ref={bar} data-wrap={wrap}>
        <div className="gt-duration-cell">
          <div>
            <b>Hours</b>
            <span>:</span>
            <b>Mins</b>
          </div>
          <div>
            <FigureInput
              label="Hours"
              zero
              max={168}
              value={hours}
              onChange={(v) => patch({ seconds: v * 3600 + mins * 60 + remaining })}
              onKeyDown={nextInput}
            />
            <span>:</span>
            <FigureInput
              label="Mins"
              zero
              max={59}
              value={mins}
              onChange={(v) => patch({ seconds: hours * 3600 + v * 60 + remaining })}
              onKeyDown={nextInput}
            />
          </div>
        </div>
        {hasAgris && (
          <div className="gt-loot-cell gt-agris-cell">
            <Tip text="Toggle Agris’s Fever">
              <button
                type="button"
                aria-label="Agris"
                aria-pressed={agris}
                onClick={() => patch({ agris: agris ? 0 : run.agris, tracker: { ...run.tracker, agrisOn: !agris } })}
              >
                Agris{agris ? <img src={buffImage(1000)} alt="On" /> : <FaXmark />}
              </button>
            </Tip>
            <FigureInput
              label="Agris points used"
              value={run.agris}
              max={10000000}
              onChange={(v) => patch({ agris: v, tracker: { ...run.tracker, agrisOn: v > 0 || agris } })}
              onKeyDown={nextInput}
            />
          </div>
        )}
        {life && (
          <>
            {extra('Mastery', run.mastery, (mastery) => patch({ mastery }), 9999)}
            {extra('Energy', run.energy, (energy) => patch({ energy }), 1e5)}
          </>
        )}
        {spot.mode === 'scrolls' &&
          extra(
            'Scrolls',
            run.tracker?.repetitions ?? 0,
            (repetitions) => patch({ tracker: { ...run.tracker, repetitions } }),
            1e7,
          )}
        {lines.map((row) => {
          const item = lineFor(row, prices.book, spot)
          return (
            <div key={row.drop.key} className="gt-loot-cell" data-filled={!!row.quantity}>
              <Tip
                text={
                  <>
                    <b>{row.drop.name}</b>
                    <br />
                    {number(item.price)} silver · {channels[item.channel]}
                    {row.quantity > 0 && (
                      <>
                        <br />
                        {number(itemProceeds(item, run.tax))} silver after taxes
                      </>
                    )}
                  </>
                }
              >
                <div>
                  <ItemArt item={row.drop} round size={40} tip={false} />
                </div>
              </Tip>
              <FigureInput
                label={'Quantity of ' + row.drop.name}
                value={row.quantity}
                onChange={(quantity) => updateLine(row, { quantity })}
                onKeyDown={nextInput}
                onPaste={(e) => {
                  if (paste(e.clipboardData.getData('text/plain'), row)) e.preventDefault()
                }}
              />
            </div>
          )
        })}
        <div className="gt-qty-options">
          {canExpand ? (
            <Tip text={expanded ? 'Hide enhanced items' : 'Show enhanced items'}>
              <button
                type="button"
                aria-label={expanded ? 'Hide enhanced items' : 'Show enhanced items'}
                onClick={expand}
              >
                {expanded ? <FaChevronLeft /> : <FaChevronRight />}
              </button>
            </Tip>
          ) : (
            <Tip text="Add item">
              <button type="button" aria-label="Add item" onClick={() => add(true)}>
                <FaPlus />
              </button>
            </Tip>
          )}
          <Tip text={wrap ? 'Single row' : 'Wrap items'}>
            <button type="button" aria-label="Wrap items" aria-pressed={wrap} onClick={() => setWrap((v) => !v)}>
              <FaArrowTurnDown />
            </button>
          </Tip>
        </div>
      </div>
      {adding && (
        <DropDialog
          manual
          prices={prices}
          close={() => add(false)}
          choose={(item) => {
            addLine(item)
            add(false)
          }}
        />
      )}
    </div>
  )
}
export function ItemPrices({ lines, spot, prices, run, updateLine, addLine, removeLine }: EntryLines) {
  const [editing, open] = useState<TrackerDrop>()
  const [adjust, setAdjust] = useState<EntryLine['drop']['key']>()
  const [add, adding] = useState(false)
  const show = lines.find((l) => l.drop.key === adjust)
  function modify(row: EntryLine, fields: Partial<Loot>) {
    updateLine(row, { manual: { ...row.manual, ...fields } })
  }
  return (
    <Section title="Item Prices" initial className="gt-entry-prices">
      <div className="gt-price-labels">
        <b>Price</b>
        <b>Tax</b>
      </div>
      {lines.map((row) => {
        const d = row.drop,
          item = lineFor(row, prices.book, spot),
          market = item.channel === 'market'
        const source =
          item.quote?.source ??
          (row.manual?.price !== undefined
            ? 'Session price'
            : row.original
              ? 'Saved price'
              : prices.book.priceFor(d).source)
        return (
          <div className="gt-price-line" key={d.key} data-cost={item.channel === 'cost' || undefined}>
            <Tip text={'Custom price · ' + d.name}>
              <Action square small aria-label={'Custom price for ' + d.name} onClick={() => open(d)}>
                <FaPenToSquare />
              </Action>
            </Tip>
            <Tip
              text={
                <>
                  {d.name}
                  <br />
                  {source} · {channels[item.channel]}
                  <br />
                  Change sale method
                </>
              }
            >
              <button type="button" aria-label={'Sale method for ' + d.name} onClick={() => setAdjust(d.key)}>
                <ItemArt item={d} size={30} tip={false} />
                {item.price === 0 && !item.knownZero && !!row.quantity && <FaTriangleExclamation />}
              </button>
            </Tip>
            <FigureInput
              label={'Price of ' + d.name}
              zero
              value={item.price}
              onChange={(price) => modify(row, { price, quote: undefined, knownZero: undefined })}
              max={1e13}
            />
            <Tick
              label={'Tax on ' + d.name}
              value={market}
              disabled={item.channel === 'cost' || item.channel === 'keep'}
              onChange={(tax) => modify(row, { channel: tax ? 'market' : 'vendor' })}
            />
          </div>
        )
      })}
      <div className="gt-price-actions">
        <Action small onClick={() => adding(true)}>
          <FaPlus />
          Add item
        </Action>
        <Tip text="Replace displayed prices and tax settings with current quotes">
          <Action
            small
            onClick={() => {
              for (const line of lines) {
                const value = prices.book.priceFor(line.drop)
                if (value.source === 'Unpriced') continue
                const l = lineFor(line, prices.book, spot)
                updateLine(line, {
                  original: undefined,
                  manual: {
                    pass: l.pass,
                    ...(l.channel === 'keep' || l.channel === 'cost' ? { channel: l.channel } : {}),
                  },
                })
              }
            }}
          >
            <FaRotateLeft />
            Current prices
          </Action>
        </Tip>
      </div>
      {editing && (
        <PriceDialog
          drop={editing}
          close={() => open(undefined)}
          prices={prices}
          tax={run.tax}
          onSave={(rule) => {
            const row = lines.find((l) => l.drop.key === editing.key)
            if (row) {
              const item = lineFor(row, prices.book, spot)
              updateLine(row, {
                original: undefined,
                manual: {
                  pass: item.pass,
                  ...(['keep', 'cost'].includes(item.channel) ? { channel: item.channel } : {}),
                },
              })
            }
          }}
        />
      )}
      {show && (
        <SaleDialog
          row={show}
          remove={() => removeLine(show)}
          item={lineFor(show, prices.book, spot)}
          close={() => setAdjust(undefined)}
          modify={(v) => modify(show, v)}
          reset={() => updateLine(show, { original: undefined, manual: undefined })}
        />
      )}
      {add && (
        <DropDialog
          manual
          prices={prices}
          close={() => adding(false)}
          choose={(item) => {
            addLine(item)
            adding(false)
          }}
        />
      )}
    </Section>
  )
}
function SaleDialog({
  row,
  item,
  modify,
  reset,
  close,
  remove,
}: {
  remove: () => void
  row: EntryLine
  item: Loot
  modify: (patch: Partial<Loot>) => void
  reset: () => void
  close: () => void
}) {
  return (
    <Sheet title={item.item} icon={<ItemArt item={row.drop} tip={false} />} close={close}>
      <div className="gt-sheet-inner">
        <label>Sale method</label>
        <Choice
          label="Sale method"
          options={Object.entries(channels)
            .filter(([k]) => !row.trash || ['market', 'vendor'].includes(k))
            .map(([value, label]) => ({ value, label }))}
          value={item.channel}
          onChange={(v) => modify({ channel: v as Loot['channel'] })}
        />
        {item.channel === 'market' && !row.trash && (
          <div className="gt-inline">
            <Tick label="Merchant Ring or pass" value={!!item.pass} onChange={(pass) => modify({ pass })} />
            Merchant Ring or pass
          </div>
        )}
        <small>Keep excludes the item from silver totals. Cost subtracts its full value.</small>
      </div>
      <div className="gt-sheet-actions">
        {row.extra && (
          <Action
            tone="red"
            onClick={() => {
              remove()
              close()
            }}
          >
            Remove item
          </Action>
        )}
        <Action
          onClick={() => {
            reset()
            close()
          }}
        >
          Reset price
        </Action>
        <Action tone="green" onClick={close}>
          Done
        </Action>
      </div>
    </Sheet>
  )
}
