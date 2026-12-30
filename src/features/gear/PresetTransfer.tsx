import { useState } from 'react'
import { Copy, Download, Upload } from 'lucide-react'
import { Button, Input, Modal } from '@/components/ui'
import { copyText } from '@/lib/clipboard'
import { type Build } from './build'
import { type LoadoutKind, loadoutNames } from './loadoutPresets'
import { garmothPresetCode, readPlannerInput } from './presetCodes'
import { publicDocumentFor } from './validation'
import { download, fileName } from './imageCard'

type Props = { kind: LoadoutKind; close: () => void }
const maxBytes = 450000
export function ImportPreset({ kind, close, build, review }: Props & { build: Build; review: (b: Build) => void }) {
  const [raw, setRaw] = useState('')
  const [error, setError] = useState('')
  const parse = (value: string) => {
    let doc
    try {
      if (new TextEncoder().encode(value).length > maxBytes) throw new Error()
      doc = readPlannerInput(JSON.parse(value), build)
    } catch {
      doc = null
    }
    if (!doc) {
      setError('Check that the full code is present and the items or skills are compatible.')
      return
    }
    if (doc.part !== kind) {
      setError('Choose a ' + loadoutNames[kind].toLowerCase() + ' preset for this editor.')
      return
    }
    review(doc.build)
  }
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title={'Import ' + loadoutNames[kind].toLowerCase() + ' preset'}
      description="Paste a Garmoth preset code or choose an exported JSON file. Review the new copy before saving."
    >
      <div className="stack">
        <label className="ui-field">
          <span>Preset code</span>
          <textarea
            aria-label="Preset code"
            className="ui-input gl-preset-code"
            rows={5}
            value={raw}
            maxLength={maxBytes}
            spellCheck={false}
            placeholder="Insert copied preset"
            onChange={(e) => {
              setRaw(e.target.value)
              setError('')
            }}
          />
        </label>
        <Input
          type="file"
          label="Choose JSON file"
          accept=".json,application/json"
          onChange={async (e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (!file) return
            if (file.size > maxBytes) {
              setError('Maximum file size is 450 KB.')
              return
            }
            try {
              parse(await file.text())
            } catch {
              setError('Cannot read this file.')
            }
          }}
        />
        {error && (
          <div role="alert" className="gear-negative">
            {error}
          </div>
        )}
        <div className="gear-actions">
          <Button onClick={close}>Cancel</Button>
          <Button variant="primary" onClick={() => parse(raw)} disabled={!raw.trim()}>
            <Upload size={15} />
            Review preset
          </Button>
        </div>
      </div>
    </Modal>
  )
}

export function ExportPreset({ kind, close, build }: Props & { build: Build }) {
  const code = garmothPresetCode(build, kind)
  const json = () =>
    download(
      new Blob([JSON.stringify(publicDocumentFor(build, kind), null, 2)], { type: 'application/json' }),
      fileName(build.name) + '-' + kind + '.json',
    )
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      title={'Export ' + loadoutNames[kind].toLowerCase() + ' preset'}
      description={build.name}
    >
      <div className="stack">
        {code ? (
          <>
            <label className="ui-field">
              <span>Garmoth preset code</span>
              <textarea
                aria-label="Garmoth preset code"
                className="ui-input gl-preset-code"
                value={code}
                rows={4}
                readOnly
                onFocus={(e) => e.currentTarget.select()}
              />
            </label>
            <small className="muted">
              {kind === 'crystals'
                ? 'The code keeps socket positions. Each character uses their own unlocks.'
                : kind === 'consumables'
                  ? 'The code includes the selected items. Download JSON to keep session length and custom durations.'
                  : 'The code keeps the class, specialization, skills and effects. Download JSON to include your notes.'}
            </small>
          </>
        ) : (
          <p className="muted">
            This selection contains custom or legacy entries that a Garmoth code cannot represent. Download the complete
            JSON instead.
          </p>
        )}
        <div className="gear-actions">
          <Button onClick={json}>
            <Download size={15} />
            Download JSON
          </Button>
          {code && (
            <Button variant="primary" onClick={() => void copyText(code, 'Preset code copied')}>
              <Copy size={15} />
              Copy code
            </Button>
          )}
        </div>
      </div>
    </Modal>
  )
}
