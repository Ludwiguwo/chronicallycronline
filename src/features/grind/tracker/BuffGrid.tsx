import { useState } from 'react'
import { Tabs, ToggleGroup } from 'radix-ui'
import { FaFlag, FaFlask, FaPlus, FaTrash, FaThumbtack } from 'react-icons/fa6'
import { Input } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { toast } from 'sonner'
import { sessionPinsSchema, type SessionPins } from './preferences'
import { Action, FigureInput, Sheet, Tick, Tip } from './controls'
import { displayedBuffs, defaultEventPins, eventBuffs, buffMap, changeBuff, rateFor, type DropBuff } from './rate'
import type { CustomBuff, RunDetails, Session } from '../session'
import { number } from './stats'

export function BuffIcon({
  buff,
  size = 32,
  tip = true,
  active = true,
}: {
  buff: DropBuff
  size?: number
  tip?: boolean
  active?: boolean
}) {
  const effect = [
    buff.rate ? 'Drop Rate ' + (buff.rate > 0 ? '+' : '') + buff.rate + '%' : '',
    buff.amount ? 'Drop Amount ' + (buff.amount > 0 ? '+' : '') + buff.amount + '%' : '',
  ]
    .filter(Boolean)
    .join(' · ')
  const icon = (
    <span className="gt-buff-art" style={{ width: size, height: size }} data-active={active}>
      {buff.flag ? (
        <FaFlag aria-label={buff.name} className={'gt-flag-' + buff.flag} size={size * 0.78} />
      ) : buff.image ? (
        <img src={(!active && buff.disabledImage) || buff.image} alt={buff.name} />
      ) : (
        <FaFlask />
      )}
      {buff.mark && (
        <span className="gt-buff-grade" aria-hidden="true" style={{ fontSize: Math.round(size * 0.5625) }}>
          {buff.mark}
        </span>
      )}
    </span>
  )
  return tip ? (
    <Tip
      text={
        <>
          {buff.name}
          {effect && (
            <>
              <br />
              {effect}
            </>
          )}
        </>
      }
    >
      {icon}
    </Tip>
  ) : (
    icon
  )
}
const defaultPins: SessionPins = { pins: defaultEventPins, custom: [] }
function PinEditor({ settings, save }: { settings: SessionPins; save: (v: SessionPins) => void }) {
  const [next, set] = useState(settings)
  function pin(id: string, checked: boolean) {
    set((prev) => ({ ...prev, pins: checked ? [...prev.pins, id] : prev.pins.filter((k) => k !== id) }))
  }
  const custom = next.custom.map((b) => ({ ...b, image: '', extra: true }))
  return (
    <>
      <p className="gt-entry-hint">Choose shortcuts for this region. Active buffs stay visible in the session.</p>
      <div className="gt-pin-list">
        {[...eventBuffs, ...custom].map((b) => (
          <div key={b.id}>
            <label>
              <Tick label={'Pin ' + b.name} value={next.pins.includes(b.id)} onChange={(v) => pin(b.id, v)} />
              <BuffIcon buff={b} size={30} tip={false} />
              <span>{b.name}</span>
              <small>
                {b.rate ? number(b.rate, 2) + '%' : ''}
                {b.amount ? ' · ' + number(b.amount, 2) + '% amount' : ''}
              </small>
            </label>
            {!b.image && (
              <Action
                small
                square
                aria-label={'Remove shortcut ' + b.name}
                onClick={() =>
                  set((p) => ({
                    pins: p.pins.filter((k) => k !== b.id),
                    custom: p.custom.filter((c) => c.id !== b.id),
                  }))
                }
              >
                <FaTrash />
              </Action>
            )}
          </div>
        ))}
      </div>
      <div className="gt-sheet-actions">
        <Action onClick={() => set((p) => ({ ...p, pins: defaultEventPins }))}>Defaults</Action>
        <Action tone="green" onClick={() => save(next)}>
          <FaThumbtack /> Save pins
        </Action>
      </div>
    </>
  )
}
export function BuffSetup({
  run,
  update,
  automate,
}: {
  run: Session
  update: (fields: Partial<RunDetails>) => void
  automate: () => void
}) {
  const meta = run.tracker!
  const [adding, add] = useState(false)
  const [stored, persist] = useSaved('grind.sessionBuffs.' + run.region, defaultPins)
  const parsed = sessionPinsSchema.safeParse(stored)
  const settings = parsed.data ?? defaultPins
  const [pinNew, pin] = useState(false)
  const [name, label] = useState('')
  const [rate, setRate] = useState(0),
    [amount, setAmount] = useState(0)
  const ids = meta.buffs ?? (run.scroll ? ['scroll' + run.scroll] : [])
  const choices = displayedBuffs(meta, settings),
    custom = meta.customBuffs ?? []
  const result = rateFor({ ...meta, buffs: ids }, meta.agrisOn ?? run.agris > 0)
  function modify(fields: Partial<RunDetails>) {
    update({ buffs: ids, ...fields })
    automate()
  }
  function toggle(buff: DropBuff) {
    const buffs = changeBuff(ids, buff)
    const extra = settings.custom.find((row) => row.id === buff.id)
    if (!buffMap.has(buff.id) && extra && !custom.some((b) => b.id === extra.id) && buffs.includes(buff.id)) {
      if (custom.length >= 32) {
        toast.error('Remove a custom buff before adding another.')
        return
      }
      modify({ customBuffs: [...custom, extra], buffs })
      return
    }
    modify({ buffs })
  }
  function savePins(value: SessionPins) {
    if (!parsed.success) {
      toast.error('The saved shortcuts could not be read. Export a backup from Settings.')
      return false
    }
    const updated = sessionPinsSchema.safeParse(value)
    if (!updated.success) {
      toast.error('Remove a shortcut before adding another.')
      return false
    }
    persist(updated.data)
    add(false)
    return true
  }
  function create() {
    if (!name.trim() || Math.abs(rate) > 1000 || Math.abs(amount) > 1000 || custom.length >= 32) return
    const id = crypto.randomUUID()
    const next: CustomBuff = { id, name: name.trim(), rate, amount }
    if (pinNew && !savePins({ custom: [...settings.custom, next], pins: [...settings.pins, id] })) return
    modify({ customBuffs: [...custom, next], buffs: [...ids, id] })
    add(false)
    label('')
    setRate(0)
    setAmount(0)
    pin(false)
  }
  function pick(b: DropBuff) {
    const active = ids.includes(b.id)
    const description = [
      b.name,
      b.rate ? 'Drop Rate ' + (b.rate > 0 ? '+' : '') + b.rate + '%' : '',
      b.amount ? 'Drop Amount ' + (b.amount > 0 ? '+' : '') + b.amount + '%' : '',
    ].filter(Boolean)
    return (
      <Tip
        key={b.id}
        text={
          <>
            {description.map((v) => (
              <div key={v}>{v}</div>
            ))}
          </>
        }
      >
        <button type="button" aria-label={b.name} aria-pressed={active} onClick={() => toggle(b)}>
          <BuffIcon buff={b} tip={false} size={36} active={active} />
          {active && !!b.rate && <span>{b.rate}%</span>}
        </button>
      </Tip>
    )
  }
  return (
    <div className="gt-buff-card">
      <Tip
        text={
          <>
            <div>
              {number(result.buffs, 2)}% from buffs + {number(result.bonuses, 2)}% bonuses
            </div>
            <div>
              Before cap {number(result.raw, 2)}% · Limit {number(result.cap, 2)}%
            </div>
            <div>Drop Amount {number(result.amount, 2)}%</div>
            <div>Adjust the estimate in Session details.</div>
          </>
        }
      >
        <h3 tabIndex={0}>
          Drop Rate: <b>{number(run.dropRate, 3)}%</b>
        </h3>
      </Tip>
      <div className="gt-buff-body">
        <div className="gt-buff-grid">
          <div>{choices.filter((b) => !b.extra).map(pick)}</div>
          <div>
            {choices.filter((b) => b.extra).map(pick)}
            <Tip text="Pinned buffs and custom effects">
              <button type="button" aria-label="Add custom buff" onClick={() => add(true)}>
                <FaPlus />
              </button>
            </Tip>
          </div>
        </div>
        <div className="gt-form-grid gt-rate-options">
          <label>
            Ecology Drop Rate
            <FigureInput
              suffix="%"
              label="Ecology Drop Rate"
              zero
              fraction
              max={1000}
              value={meta.ecology ?? 0}
              onChange={(ecology) => modify({ ecology })}
            />
          </label>
          <div>
            7.000 Family Fame
            <ToggleGroup.Root
              type="single"
              className="gt-choice-pair is-enabled"
              value={meta.fame ? 'yes' : 'no'}
              onValueChange={(v) => v && modify({ fame: v === 'yes' })}
              aria-label="7.000 Family Fame"
            >
              <ToggleGroup.Item value="yes">Yes</ToggleGroup.Item>
              <ToggleGroup.Item value="no">No</ToggleGroup.Item>
            </ToggleGroup.Root>
          </div>
          <label>
            Additional Drop RATE
            <FigureInput
              label="Additional Drop RATE"
              fraction
              suffix="%"
              min={-1000}
              max={10000}
              zero
              value={meta.additionalRate ?? 0}
              onChange={(additionalRate) => modify({ additionalRate })}
            />
          </label>
          <label>
            Additional Drop AMOUNT
            <FigureInput
              label="Additional Drop AMOUNT"
              suffix="%"
              fraction
              min={-1000}
              max={10000}
              zero
              value={meta.additionalAmount ?? 0}
              onChange={(additionalAmount) => modify({ additionalAmount })}
            />
          </label>
          <label>
            Node Level
            <FigureInput
              label="Node Level"
              max={20}
              zero
              value={meta.node ?? 0}
              onChange={(node) => modify({ node })}
            />
          </label>
        </div>
      </div>
      {adding && (
        <Sheet title="Session buffs" className="gt-session-buffs" icon={<FaFlask />} close={() => add(false)}>
          <Tabs.Root defaultValue="pins">
            <Tabs.List className="gt-pin-tabs" aria-label="Session buffs">
              <Tabs.Trigger value="pins">Pinned buffs</Tabs.Trigger>
              <Tabs.Trigger value="add">Custom buff</Tabs.Trigger>
            </Tabs.List>
            <Tabs.Content value="pins">
              <PinEditor settings={settings} save={savePins} />
            </Tabs.Content>
            <Tabs.Content value="add">
              <div className="gt-sheet-inner">
                {custom.map((row) => (
                  <div className="gt-custom-buff" key={row.id}>
                    <span>{row.name}</span>
                    <small>
                      {row.rate}% rate · {row.amount}% amount
                    </small>
                    <Action
                      square
                      small
                      aria-label={'Remove ' + row.name}
                      onClick={() =>
                        modify({
                          customBuffs: custom.filter((b) => b.id !== row.id),
                          buffs: ids.filter((k) => k !== row.id),
                        })
                      }
                    >
                      <FaTrash />
                    </Action>
                  </div>
                ))}
                <Input label="Buff name" value={name} onChange={(e) => label(e.target.value)} maxLength={70} />
                <div className="gt-form-grid">
                  <label>
                    Drop Rate
                    <FigureInput
                      label="Custom drop rate"
                      fraction
                      value={rate}
                      onChange={setRate}
                      min={-1000}
                      max={1000}
                      suffix="%"
                    />
                  </label>
                  <label>
                    Drop Amount
                    <FigureInput
                      label="Custom drop amount"
                      fraction
                      value={amount}
                      onChange={setAmount}
                      min={-1000}
                      max={1000}
                      suffix="%"
                    />
                  </label>
                </div>
                <label className="gt-inline">
                  <Tick
                    label="Pin for future sessions"
                    value={pinNew}
                    onChange={pin}
                    disabled={settings.custom.length >= 32 && !pinNew}
                  />
                  Pin for future sessions
                </label>
              </div>
              <div className="gt-sheet-actions">
                <Action onClick={() => add(false)}>Cancel</Action>
                <Action
                  tone="green"
                  onClick={create}
                  disabled={
                    !name.trim() ||
                    (!rate && !amount) ||
                    Math.abs(rate) > 1000 ||
                    Math.abs(amount) > 1000 ||
                    custom.length >= 32
                  }
                >
                  Add
                </Action>
              </div>
            </Tabs.Content>
          </Tabs.Root>
        </Sheet>
      )}
    </div>
  )
}
