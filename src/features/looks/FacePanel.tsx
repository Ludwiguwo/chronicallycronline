import { RotateCcw } from 'lucide-react'
import { Button, Input, Select } from '@/components/ui'
import { options } from './common'
import { Range } from './Range'
import {
  basicFace,
  setVisible,
  facialFeatures,
  facePresets,
  faceKeys,
  faceRanges,
  expressionNames,
  expressions,
  expressionName,
  hairStyles,
  earTypes,
  earrings,
  spectacles,
  markings,
  winks,
  type Look,
  type Face,
} from './lookModel'

export function ExpressionPanel({ look, edit }: { look: Look; edit: (look: Look) => void }) {
  const face = facialFeatures(look)
  const selected = expressionName(face)
  return (
    <>
      <div className="row lk-between">
        <h3>Expression presets</h3>
        {!selected && <span className="lk-mini">Custom</span>}
      </div>
      <div className="lk-expressions" role="group" aria-label="Expression presets">
        {expressionNames.map((name) => (
          <Button
            key={name}
            size="sm"
            aria-pressed={name === selected}
            onClick={() => edit({ ...look, face: { ...face, ...expressions[name] } })}
          >
            {name}
          </Button>
        ))}
      </div>
    </>
  )
}

export function FacePanel({ look, edit }: { look: Look; edit: (look: Look, group?: string) => void }) {
  const face = facialFeatures(look)
  const set = (change: Partial<Face>, group?: string) => edit({ ...look, face: { ...face, ...change } }, group)
  const hidden = !!look.hidden?.includes('head')
  const covered = look.gear.head === 'Great helm' || look.gear.head === 'Hood'
  return (
    <>
      <div className="row lk-between">
        <h3>Face presets</h3>
        <Button size="sm" variant="ghost" onClick={() => edit({ ...look, face: { ...basicFace }, jaw: 100 })}>
          <RotateCcw />
          Reset face
        </Button>
      </div>
      {covered && (
        <div className="lk-headpiece stack">
          <p className="muted">
            {hidden
              ? 'The headpiece is hidden. You can show it again without losing these edits.'
              : look.gear.head === 'Great helm'
                ? 'The great helm covers the face and hair.'
                : 'The hood covers long hair and some accessories.'}
          </p>
          <Button size="sm" onClick={() => edit(setVisible(look, 'head', hidden))}>
            {hidden ? 'Show headpiece' : 'Hide headpiece'}
          </Button>
        </div>
      )}
      <div className="lk-face-presets">
        {Object.entries(facePresets).map(([name, preset]) => (
          <Button
            key={name}
            size="sm"
            aria-pressed={Object.entries(preset).every(([k, v]) => face[k as keyof Face] === v)}
            onClick={() => set(preset)}
          >
            {name}
          </Button>
        ))}
      </div>
      <ExpressionPanel look={look} edit={edit} />
      <div className="lk-two lk-gear">
        <Select
          label="Hair style"
          value={look.hair}
          options={options(hairStyles)}
          onChange={(hair) => edit({ ...look, hair: hair as Look['hair'] })}
        />
        <Select
          label="Ear shape"
          value={face.ears}
          options={options(earTypes)}
          onChange={(ears) => set({ ears: ears as Face['ears'] })}
        />
        <Select
          label="Earrings"
          value={face.earrings}
          options={options(earrings)}
          onChange={(earrings) => set({ earrings: earrings as Face['earrings'] })}
        />
        <Select
          label="Eyewear"
          value={face.glasses}
          options={options(spectacles)}
          onChange={(glasses) => set({ glasses: glasses as Face['glasses'] })}
        />
        <Select
          label="Face detail"
          value={face.mark}
          options={options(markings)}
          onChange={(mark) => set({ mark: mark as Face['mark'] })}
        />
        <Select
          label="Wink"
          value={face.wink}
          options={options(winks)}
          onChange={(wink) => set({ wink: wink as Face['wink'] })}
        />
        <div className="lk-face-colors">
          <Input
            type="color"
            label="Lips"
            value={face.lips}
            onChange={(e) => set({ lips: e.target.value }, 'face-lips')}
          />
          <Input
            type="color"
            label="Eyes"
            value={look.dyes.eyes}
            onChange={(e) => edit({ ...look, dyes: { ...look.dyes, eyes: e.target.value } }, 'dye-eyes')}
          />
        </div>
      </div>
      <h3>Facial features</h3>
      <Range
        label="Jaw width"
        min={80}
        max={120}
        value={look.jaw}
        suffix="%"
        reset={100}
        change={(jaw) => edit({ ...look, jaw }, 'jaw')}
      />
      {faceKeys.map((key) => {
        const { label, min, max, initial, suffix } = faceRanges[key]
        return (
          <Range
            key={key}
            label={label}
            min={min}
            max={max}
            value={face[key]}
            suffix={suffix}
            reset={initial}
            change={(value) => set({ [key]: value }, 'face-' + key)}
          />
        )
      })}
      <p className="muted lk-caption">
        Move Expression left to frown or right to smile. A wink keeps one eye closed regardless of eye openness.
        Double-click a slider to restore its original value.
      </p>
    </>
  )
}
