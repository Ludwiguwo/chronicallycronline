import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeftRight, Copy, Shirt, TriangleAlert } from 'lucide-react'
import { Button, Check, Select, Switch } from '@/components/ui'
import { ExportLook, ImportLook, wardrobeRoot } from './closet'
import { newId, options } from './common'
import { Swatches } from './gallery'
import { Range } from './Range'
import Studio from './Studio'
import { lookKind, Share } from './sharing'
import type { Card } from './albumModel'
import type { Look } from './lookModel'
import {
  allRegions,
  faceRegions,
  initialSwap,
  previewSwap,
  regionNames,
  shapedRegions,
  studies,
  swapSource,
  swapNotices,
  transfers,
  type Region,
  type Transfer,
} from './swapModel'

function RegionPicker({
  selected,
  choose,
  strength,
  blend,
}: {
  selected: Region[]
  choose: (value: Region[]) => void
  strength: number
  blend: (value: number) => void
}) {
  return (
    <div className="lk-regions stack">
      <div className="row lk-between">
        <h3>Regions · {selected.length}</h3>
        <div className="row">
          <Button size="sm" variant="ghost" onClick={() => choose(faceRegions)}>
            Face only
          </Button>
          <Button size="sm" variant="ghost" onClick={() => choose(allRegions)}>
            All
          </Button>
          <Button size="sm" variant="ghost" onClick={() => choose([])}>
            Clear
          </Button>
        </div>
      </div>
      <div className="lk-region-grid" role="group" aria-label="Regions to transfer">
        {allRegions.map((key) => (
          <Check
            key={key}
            label={regionNames[key]}
            checked={selected.includes(key)}
            onChange={(checked) => choose(checked ? [...selected, key] : selected.filter((k) => k !== key))}
          />
        ))}
      </div>
      {selected.some((key) => shapedRegions.includes(key)) && (
        <>
          <Range label="Shape blend" min={1} max={100} value={strength} suffix="%" change={blend} reset={100} />
          <p className="muted lk-caption">Blend changes measurements. Colors, styles and winks copy in full.</p>
        </>
      )}
    </div>
  )
}

export default function Swapper({
  cards,
  save,
  incoming,
}: {
  cards: Card[]
  save: (look: Look) => void
  incoming?: unknown
}) {
  const [initial] = useState(() => initialSwap(cards, incoming))
  const { picked } = initial
  const [imports, setImports] = useState<Card[]>([])
  const [base, setBase] = useState(initial.base)
  const [donor, setDonor] = useState(initial.donor)
  const [part, choose] = useState<Transfer>('Face regions')
  const [compare, showCompare] = useState(true)
  const [regions, select] = useState<Region[]>(faceRegions)
  const [strength, blend] = useState(100)
  const [reveal, showFace] = useState<boolean>()
  const [invalid, setInvalid] = useState(!!incoming && !picked)
  const all = [...(picked ? [picked] : []), ...imports, ...studies, ...cards]
  const origin = all.find((c) => c.id === base) ?? cards[0]
  const source = all.find((c) => c.id === donor) ?? studies[0]
  const choices = all.map((c) => {
    const group = c.record
      ? 'Saved'
      : c.starter
        ? ''
        : c.id.startsWith('study-')
          ? 'Face study'
          : c === picked
            ? 'From album'
            : 'Imported'
    return { value: c.id, label: [c.data.title, c.data.character, group].filter(Boolean).join(' · ') }
  })
  const preview = previewSwap(origin, source, part, regions, strength)
  const { result, issue, covered } = preview
  const partial = part === 'Face regions'
  const showUncovered = covered && (reveal ?? partial)
  const warnings = swapNotices(preview, showUncovered)
  return (
    <div className="lk-transfer">
      <div className="panel lk-pad stack lk-swap-settings">
        <div className="row lk-between">
          <h2>Preset swapper</h2>
          <ImportLook
            onRead={(look) => {
              const next = swapSource(look, 'file-' + newId())
              if (!next) return
              setInvalid(false)
              setImports((current) => [next, ...current])
              setDonor(next.id)
            }}
            onInvalid={() => setInvalid(true)}
          />
        </div>
        <p className="muted lk-caption">
          Import a companion preset as a source or choose a saved look. Both originals stay intact. Photos won’t
          transfer.
        </p>
        {invalid && (
          <div className="lk-swap-alert" role="status">
            <TriangleAlert />
            <span>
              Incompatible preset. Choose a ChronicallyCronline look JSON file. The preview still uses the selections
              below.
            </span>
          </div>
        )}
        <Select label="Start with" value={origin.id} onChange={setBase} options={choices} />
        <Select
          label="Take from"
          value={source.id}
          onChange={(value) => {
            setDonor(value)
            setInvalid(false)
          }}
          options={choices}
        />
        <div className="row lk-between">
          <Button
            size="sm"
            onClick={() => {
              setBase(source.id)
              setDonor(origin.id)
              setInvalid(false)
            }}
          >
            <ArrowLeftRight />
            Switch direction
          </Button>
          <Swatches look={result} />
        </div>
        <Select label="Transfer" options={options(transfers)} value={part} onChange={(v) => choose(v as Transfer)} />
        {partial && <RegionPicker selected={regions} choose={select} strength={strength} blend={blend} />}
        <p className="muted lk-caption">
          Keeps the starting class, pose and lighting. All class tags use the same original 3D mannequin. Native game
          files are unsupported.
        </p>
      </div>
      <div className="stack lk-swap-preview">
        <div className="row lk-between">
          <Switch label="Compare with original" checked={compare} onChange={showCompare} />
          {covered && <Switch label="Hide headpieces in preview" checked={showUncovered} onChange={showFace} />}
        </div>
        <Studio
          swap
          look={result}
          comparison={compare ? origin.data : undefined}
          reveal={showUncovered}
          faceMode={partial}
        />
        {warnings.length > 0 && (
          <div className="lk-swap-alert" role="status">
            <TriangleAlert />
            <div>
              {warnings.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          </div>
        )}
        <div className="row lk-swap-actions">
          <Button disabled={!!issue} variant="primary" onClick={() => save(result)}>
            <Copy />
            Save as new look
          </Button>
          <Button asChild>
            <Link to={wardrobeRoot + '/create'} state={{ look: result }}>
              <Shirt />
              Continue in dressing room
            </Link>
          </Button>
          {!issue && <ExportLook look={result} />}
          {!issue && <Share small kind={lookKind} data={result} />}
        </div>
      </div>
    </div>
  )
}
