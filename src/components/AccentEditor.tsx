import { useState } from 'react'
import { Check, Palette, RotateCcw } from 'lucide-react'
import { HexColorPicker } from 'react-colorful'
import { ToggleGroup } from 'radix-ui'
import { useSaved } from '@/lib/state'
import { accentKey, accents, contrast, hexColor, readableAccent } from '@/lib/display'
import { Button, Input, Modal } from './ui'

function Choose({ initial, close, set }: { initial: string; close: () => void; set: (color: string) => void }) {
  const [raw, select] = useState(initial)
  const valid = hexColor.safeParse(raw).success
  const shown = readableAccent(raw)
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title="Site accent"
      className="st-accent-modal"
      description="Choose a highlight for site controls, links and navigation. The floating overlay has its own colors."
    >
      <div className="stack">
        <ToggleGroup.Root
          className="st-palettes"
          type="single"
          aria-label="Site color presets"
          value={shown}
          onValueChange={(v) => {
            if (v) select(v)
          }}
        >
          {Object.entries(accents).map(([name, value]) => (
            <ToggleGroup.Item key={name} value={value} aria-label={name} title={name} style={{ background: value }}>
              {shown === value && <Check size={18} />}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        <HexColorPicker color={valid ? raw : shown} onChange={select} />
        <div className="st-accent-preview">
          <Input
            label="Hex color"
            value={raw}
            onChange={(e) => select(e.target.value)}
            maxLength={7}
            placeholder="#f2bb64"
            spellCheck={false}
            aria-invalid={!valid}
          />
          <div>
            <small>Preview</small>
            <span style={{ color: shown }}>Active tool</span>
          </div>
          <span style={{ color: '#231b0f', background: shown }}>{shown.toUpperCase()}</span>
        </div>
        <p className="cc-note" role="status">
          {!valid
            ? 'Enter a # and six hexadecimal digits.'
            : (shown !== raw.toLowerCase() ? 'Lightened for readability. ' : '') +
              'Contrast on slate is ' +
              contrast(shown).toFixed(2) +
              ' to 1.'}
        </p>
        <div className="cc-form-row">
          <Button size="sm" variant="ghost" onClick={() => select(accents.Amber)}>
            <RotateCcw size={14} />
            Default
          </Button>
          <div className="row">
            <Button onClick={close}>Cancel</Button>
            <Button variant="primary" disabled={!valid} onClick={() => set(shown)}>
              Apply accent
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  )
}
export function AccentEditor() {
  const [raw, save] = useSaved<string>(accentKey, accents.Amber)
  const [open, show] = useState(false)
  const color = readableAccent(raw)
  const label = Object.entries(accents).find(([, v]) => v === color)?.[0] ?? color.toUpperCase()
  return (
    <>
      <Button onClick={() => show(true)} aria-label="Choose site accent">
        <Palette size={17} color={color} />
        {label}
      </Button>
      {open && (
        <Choose
          initial={color}
          close={() => show(false)}
          set={(hex) => {
            save(hex)
            show(false)
          }}
        />
      )}
    </>
  )
}
