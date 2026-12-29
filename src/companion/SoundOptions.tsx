import { useEffect, useRef, useState } from 'react'
import { Slider } from 'radix-ui'
import { ArrowDown, ArrowUp, FileAudio2, Pencil, Play, Plus, Trash2, Upload, X } from 'lucide-react'
import { toast } from 'sonner'
import { arrayMove } from '@dnd-kit/sortable'
import { Button, Check, Input, ItemIcon, Select, Switch, Tabs } from '@/components/ui'
import { useRegion } from '@/lib/state'
import { silver } from '@/lib/format'
import { DropPicker, useDropCatalog } from '@/features/grind/DropPicker'
import { addClip, clipLimit, clips, playSound, removeClip, stopSound, type ClipInfo } from '@/lib/soundLibrary'
import {
  limitNames,
  limitRules,
  makeRule,
  ruleSchema,
  sameItem,
  sounds,
  type DropOptions,
  type Selection,
  type SoundRule,
} from './dropRules'
import { useDropConfig } from './dropAlerts'
import '@/features/grind/base.css'
import '@/features/grind/editor.css'
import './sounds.css'

const tabs = [
  { value: 'rules', label: 'Drop rules' },
  { value: 'flash', label: 'Rare flash' },
  { value: 'library', label: 'Sound library' },
]
const kinds = [
  { value: 'value', label: 'Minimum silver value' },
  { value: 'items', label: 'Selected items' },
  { value: 'any', label: 'Any item' },
]
const builtin = Object.entries(sounds).map(([value, label]) => ({ value, label }))
const describe = (rule: SoundRule) =>
  rule.kind === 'items'
    ? rule.include.map((r) => r.item).join(', ')
    : rule.kind === 'any'
      ? 'Any item'
      : silver(rule.minimum) + ' silver or more ' + (rule.stack ? 'per stack' : 'per item')
type SoundOption = { value: string; label: string }
function message(error: unknown) {
  return error instanceof Error && !(error instanceof DOMException)
    ? error.message
    : 'This browser blocked access to local sounds.'
}
function RuleEditor({
  value,
  set,
  options,
  preview,
  done,
  cancel,
}: {
  value: SoundRule
  set: (v: SoundRule) => void
  options: SoundOption[]
  preview: (id: string) => void
  done: () => void
  cancel: () => void
}) {
  const region = useRegion()
  const { market, loading } = useDropCatalog(region)
  const patch = (changes: Partial<SoundRule>) => set({ ...value, ...changes })
  function list(key: 'include' | 'exclude', label: string) {
    const rows = value[key]
    return (
      <div className="cr-sound-picks">
        <div className="cr-sound-between">
          <strong>
            {label}{' '}
            <small>
              {rows.length} / {limitNames}
            </small>
          </strong>
          <DropPicker
            market={market}
            loading={loading}
            onPick={(picked) => {
              if (rows.some((row) => sameItem(row, picked))) {
                toast.info('Already selected')
                return
              }
              if (rows.length < limitNames) patch({ [key]: [...rows, picked] })
            }}
          >
            <Button size="sm" disabled={rows.length >= limitNames}>
              <Plus size={14} />
              {key === 'include' ? 'Add item' : 'Exclude item'}
            </Button>
          </DropPicker>
        </div>
        <div className="row">
          {rows.map((entry: Selection, i) => (
            <Button
              key={i}
              size="sm"
              aria-label={'Remove ' + entry.item + ' from ' + label}
              onClick={() => patch({ [key]: rows.filter((_, k) => k !== i) })}
            >
              {entry.id > 0 && <ItemIcon id={entry.id} size={19} />}
              <span>{entry.item}</span>
              <X size={14} />
            </Button>
          ))}
        </div>
      </div>
    )
  }
  return (
    <div className="stack cr-sound-edit">
      <div className="cr-sound-pair">
        <Select
          label="Trigger"
          value={value.kind}
          options={kinds}
          onChange={(v) => patch({ kind: v as SoundRule['kind'] })}
        />
        <div className="cr-sound-select">
          <Select label="Sound" value={value.sound} options={options} onChange={(v) => patch({ sound: v })} />
          <Button size="icon" aria-label="Preview sound" title="Preview sound" onClick={() => preview(value.sound)}>
            <Play size={15} />
          </Button>
        </div>
      </div>
      {value.kind === 'value' && (
        <div className="cr-sound-pair">
          <Input
            type="number"
            label="Minimum value in silver"
            min={1}
            max={1e14}
            step={1}
            value={value.minimum || ''}
            onChange={(e) => patch({ minimum: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
          />
          <Check label="Use total stack value" checked={value.stack} onChange={(stack) => patch({ stack })} />
        </div>
      )}
      {value.kind === 'value' && (
        <p className="cc-note">Uses the unit price in your loot list before tax, including custom prices.</p>
      )}
      {value.kind === 'items' && list('include', 'Selected items')}
      {list('exclude', 'Excluded items')}
      {!ruleSchema.safeParse(value).success && (
        <small className="cc-note">
          {value.kind === 'items'
            ? 'Choose at least one item that is not excluded.'
            : 'Enter a minimum value from 1 to 100 trillion silver.'}
        </small>
      )}
      <div className="row cc-actions-end">
        <Button onClick={cancel}>Cancel</Button>
        <Button disabled={!ruleSchema.safeParse(value).success} variant="primary" onClick={done}>
          Save rule
        </Button>
      </div>
    </div>
  )
}
export default function SoundOptions({ owner }: { owner: string }) {
  const { settings, save } = useDropConfig()
  const { volume, enabled, rules, flash } = settings
  const [tab, select] = useState('rules')
  const [editing, edit] = useState<SoundRule>()
  const [items, setItems] = useState<ClipInfo[]>([])
  const [error, warn] = useState('')
  const [loading, busy] = useState(false)
  const [confirm, remove] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const mounted = useRef(true)
  const options = builtin.concat(items.map((i) => ({ value: i.id, label: i.title })))
  const display = (key: string) => options.find((o) => o.value === key)?.label ?? 'Missing clip · Coin'
  const patch = (fields: Partial<DropOptions>) => save({ ...settings, ...fields })
  useEffect(() => {
    mounted.current = true
    void clips(owner)
      .then((rows) => {
        if (mounted.current) setItems(rows)
      })
      .catch((e) => {
        if (mounted.current) warn(message(e))
      })
    return () => {
      mounted.current = false
      stopSound(owner)
    }
  }, [owner])
  function preview(key: string) {
    if (!volume) {
      toast.info('Raise the volume to preview this sound.')
      return
    }
    void playSound(owner, key, volume)
      .then((note) => {
        if (note) toast.info(note)
      })
      .catch((e) => toast.error(message(e)))
  }
  async function fileChange(task: () => Promise<unknown>) {
    busy(true)
    warn('')
    try {
      await task()
      const rows = await clips(owner)
      if (mounted.current) setItems(rows)
    } catch (error) {
      if (mounted.current) warn(message(error))
    } finally {
      if (mounted.current) busy(false)
    }
  }
  function erase(id: string) {
    if (confirm !== id) {
      remove(id)
      return
    }
    void fileChange(async () => {
      await removeClip(owner, id)
      if (mounted.current) {
        patch({
          rules: rules.map((r) => (r.sound === id ? { ...r, sound: 'coin' } : r)),
          flash: flash.sound === id ? { ...flash, sound: 'coin' } : flash,
        })
        if (editing?.sound === id) edit({ ...editing, sound: 'coin' })
        remove('')
      }
    })
  }
  function saveRule() {
    if (!editing) return
    const validated = ruleSchema.safeParse({
      ...editing,
      ...(editing.kind !== 'items' ? { include: [] } : {}),
      ...(editing.kind !== 'value' ? { minimum: 1, stack: false } : {}),
    })
    if (!validated.success) return
    const next = validated.data
    const exists = rules.some((r) => r.id === next.id)
    if (!exists && rules.length >= limitRules) return
    patch({
      rules: exists ? rules.map((row) => (row.id === next.id ? next : row)) : [...rules, next],
      enabled: enabled || !rules.length,
    })
    edit(undefined)
  }
  return (
    <div className="stack">
      <div className="cr-sound-between">
        <Switch label="Enable drop alerts" checked={enabled} onChange={(enabled) => patch({ enabled })} />
        <div className="cr-sound-volume">
          <Slider.Root min={0} max={100} step={1} value={[volume]} onValueChange={([v]) => patch({ volume: v })}>
            <Slider.Track>
              <Slider.Range />
            </Slider.Track>
            <Slider.Thumb aria-label="Drop sound volume" />
          </Slider.Root>
          <span>{volume}%</span>
        </div>
      </div>
      <Tabs
        value={tab}
        options={tabs}
        aria-label="Drop sound settings"
        onChange={(v) => {
          select(v)
          remove('')
        }}
      />
      {tab === 'rules' ? (
        <>
          {!editing ? (
            <div>
              <Check
                checked={settings.live}
                onChange={(live) => patch({ live })}
                label="Alert during live log recognition"
              />
              <p className="cc-note">
                Recognized drops can be wrong. With this off, only adding reviewed items and market picks can trigger an
                alert.
              </p>
              {rules.map((r, i) => (
                <div className="cr-sound-rule" key={r.id}>
                  <Switch
                    checked={r.enabled}
                    aria-label={'Enable rule ' + (i + 1)}
                    onChange={(enabled) => patch({ rules: rules.map((row) => (row === r ? { ...r, enabled } : row)) })}
                  />
                  <div>
                    <strong>{describe(r)}</strong>
                    <small>
                      {display(r.sound)}
                      {r.exclude.length ? ' · ' + r.exclude.length + ' excluded' : ''}
                    </small>
                  </div>
                  <div className="row">
                    {rules.length > 1 && (
                      <>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={'Move rule ' + (i + 1) + ' up'}
                          disabled={!i}
                          onClick={() => patch({ rules: arrayMove(rules, i, i - 1) })}
                        >
                          <ArrowUp size={14} />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={'Move rule ' + (i + 1) + ' down'}
                          disabled={i === rules.length - 1}
                          onClick={() => patch({ rules: arrayMove(rules, i, i + 1) })}
                        >
                          <ArrowDown size={14} />
                        </Button>
                      </>
                    )}
                    <Button
                      size="icon"
                      aria-label={'Preview rule ' + (i + 1)}
                      variant="ghost"
                      onClick={() => preview(r.sound)}
                    >
                      <Play size={15} />
                    </Button>
                    <Button size="icon" aria-label={'Edit rule ' + (i + 1)} variant="ghost" onClick={() => edit(r)}>
                      <Pencil size={15} />
                    </Button>
                    <Button
                      size="icon"
                      aria-label={'Remove rule ' + (i + 1)}
                      variant="ghost"
                      onClick={() => {
                        const list = rules.filter((row) => row !== r)
                        patch({ rules: list, enabled: enabled && (list.length > 0 || flash.enabled) })
                        toast('Drop rule removed', {
                          action: {
                            label: 'Undo',
                            onClick: () =>
                              save((v) =>
                                v.rules.some((old) => old.id === r.id) || v.rules.length >= limitRules
                                  ? v
                                  : { ...v, enabled, rules: [...v.rules.slice(0, i), r, ...v.rules.slice(i)] },
                              ),
                          },
                        })
                      }}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </div>
                </div>
              ))}
              <div className="cr-sound-between cr-sound-footer">
                <small>
                  {rules.length ? rules.length + ' / ' + limitRules + ' rules' : 'Your first rule will turn alerts on.'}
                </small>
                <Button variant="primary" onClick={() => edit(makeRule())} disabled={rules.length >= limitRules}>
                  <Plus size={15} />
                  Add rule
                </Button>
              </div>
            </div>
          ) : (
            <RuleEditor
              value={editing}
              set={edit}
              cancel={() => edit(undefined)}
              done={saveRule}
              preview={preview}
              options={
                options.some((o) => o.value === editing.sound)
                  ? options
                  : [...options, { value: editing.sound, label: 'Missing clip · Coin' }]
              }
            />
          )}
        </>
      ) : tab === 'flash' ? (
        <div className="stack">
          <div className="cr-sound-pair">
            <Switch
              label="Rare drop flash"
              checked={flash.enabled}
              onChange={(on) => patch({ flash: { ...flash, enabled: on }, enabled: enabled || (on && !rules.length) })}
            />
            <div className="cr-sound-select">
              <Select
                label="Flash sound"
                value={flash.sound}
                options={
                  options.some((o) => o.value === flash.sound)
                    ? options
                    : [...options, { value: flash.sound, label: 'Missing clip · Coin' }]
                }
                onChange={(sound) => patch({ flash: { ...flash, sound } })}
              />
              <Button size="icon" aria-label="Preview flash sound" onClick={() => preview(flash.sound)}>
                <Play size={15} />
              </Button>
            </div>
          </div>
          <div>
            <strong>Get an early cue while watching the log</strong>
            <p className="cc-note">
              In Read log, choose a window and crop the item log. If your rare item log is separate, set a second crop.
              Watch log checks for a new band of gold before reading item names.
            </p>
            <p className="cc-note">
              This color estimate can miss a flash or mistake other highlights for a drop. The next batch within six
              seconds stays silent. Nothing enters your loot list until you review it.
            </p>
          </div>
          {flash.enabled && (!enabled || !settings.live || !volume) && (
            <p className="cc-note" role="status">
              {!enabled
                ? 'Enable drop alerts to listen.'
                : !settings.live
                  ? 'Turn on live log recognition in Drop rules to listen.'
                  : 'Raise the volume to hear this cue.'}
            </p>
          )}
        </div>
      ) : (
        <div>
          <div className="cr-sound-between">
            <strong>On this device</strong>
            <Button
              size="sm"
              loading={loading}
              disabled={items.length >= clipLimit}
              onClick={() => input.current?.click()}
            >
              <Upload size={15} />
              Add sound
            </Button>
          </div>
          <p className="cc-note">
            Choose up to {clipLimit} MP3, WAV or OGG clips. Each can be up to 2 MB and 15 seconds. The files stay in
            this browser. Missing sounds use Coin.
          </p>
          <input
            type="file"
            ref={input}
            hidden
            aria-label="Choose sound file"
            accept=".mp3,.ogg,.wav"
            onChange={(e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (file) void fileChange(() => addClip(owner, file))
            }}
          />
          {error && (
            <p role="alert" className="cc-error">
              {error}
            </p>
          )}
          {[...items, ...builtin.map((o) => ({ id: o.value, title: o.label, duration: 0 }))].map((c) => (
            <div key={c.id} className="cr-sound-rule">
              <FileAudio2 size={20} />
              <div>
                <strong>{c.title}</strong>
                <small>{c.duration ? c.duration.toFixed(1) + 's · This device' : 'Built in'}</small>
              </div>
              <div className="row">
                <Button size="sm" onClick={() => preview(c.id)} aria-label={'Preview ' + c.title}>
                  <Play size={13} />
                  Preview
                </Button>
                {c.duration > 0 &&
                  (confirm === c.id ? (
                    <>
                      <Button size="sm" disabled={loading} onClick={() => remove('')}>
                        Cancel
                      </Button>
                      <Button size="sm" variant="danger" disabled={loading} onClick={() => erase(c.id)}>
                        Delete clip
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label={'Remove ' + c.title}
                      disabled={loading}
                      onClick={() => erase(c.id)}
                    >
                      <Trash2 size={15} />
                    </Button>
                  ))}
              </div>
            </div>
          ))}
          {confirm && (
            <p role="status" className="cc-note">
              Alerts that use this clip will switch to Coin.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
