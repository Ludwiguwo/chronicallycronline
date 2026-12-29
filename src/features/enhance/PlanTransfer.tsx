import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ClipboardCopy, Download, Import, ListPlus, Share2, Upload } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Check as ChangeOption, Input, Modal } from '@/components/ui'
import { api, errorMessage, json } from '@/lib/api'
import { copyText } from '@/lib/clipboard'
import { download } from '@/lib/download'
import { silver } from '@/lib/format'
import { useRegion, useSaved } from '@/lib/state'
import { stageLabel, stepFor } from './gear'
import { getEquipment } from './equipment'
import { GearIcon } from './items'
import {
  appendUpgrades,
  applyUpgrade,
  describeUpgrade,
  documentFor,
  emptyPlan,
  FILE_LIMIT,
  PLAN_LIMIT,
  PLAN_PATH,
  readInput,
  readShare,
  SHARE_KIND,
  shareIdPattern,
  type PlanDocument,
  type Upgrade,
} from './planning'
import { percent } from './shared'
import { bounded, chanceAt, initialSession } from './simulation'

export function useUpgradePlan() {
  const region = useRegion()
  const [plan, save] = useSaved('enhance.plan.' + region, emptyPlan)
  return { plan, save, region }
}

export function AddToPlan({ upgrade, disabled = false }: { upgrade: Upgrade; disabled?: boolean }) {
  const navigate = useNavigate()
  const { plan, save, region } = useUpgradePlan()
  function add() {
    const next = appendUpgrades(plan, [upgrade])
    if (!next) {
      toast.error('The upgrade plan is full.', {
        action: { label: 'View plan', onClick: () => navigate(PLAN_PATH) },
      })
      return
    }
    save(next)
    toast.success('Upgrade added to your ' + region + ' plan', {
      action: { label: 'View plan', onClick: () => navigate(PLAN_PATH) },
    })
  }
  return (
    <Button disabled={disabled} onClick={add}>
      <ListPlus size={16} />
      Add to plan
    </Button>
  )
}

export function PlanReview({ doc, close }: { doc: PlanDocument; close: () => void }) {
  const { plan, save, region } = useUpgradePlan()
  const [session, setSession] = useSaved('enhance.session.' + region, initialSession)
  const [includePity, setPity] = useState(false)
  const navigate = useNavigate()
  const count = doc.upgrades.length
  const head = doc.upgrades[0]
  const { pityId, piece, step } = describeUpgrade(head)
  const current = getEquipment(session.settings.gear)
  const currentCounter = bounded(session.pity[pityId] ?? 0, step.pity)
  const different = currentCounter !== head.pity
  const local = describeUpgrade({ ...head, pity: currentCounter })
  const space = PLAN_LIMIT - plan.rows.length
  const add = () => {
    const result = appendUpgrades(plan, doc.upgrades)
    if (!result) return
    save(result)
    close()
    navigate(PLAN_PATH, { replace: true })
    toast.success(count === 1 ? 'Upgrade added to your plan' : count + ' upgrades added to your plan')
  }
  const apply = () => {
    setSession((previous) => applyUpgrade(previous, head, different && includePity))
    close()
    navigate('/enhancing-simulator', { replace: true })
    toast.success('Simulator setup applied')
  }
  return (
    <div className="enh-review stack">
      <div className="table-scroll enh-review-table">
        <table className="data-table enh-table">
          <thead>
            <tr>
              <th>Equipment</th>
              <th>Stack</th>
              <th>Agris</th>
              <th>Next roll</th>
              <th>Crons</th>
              <th>Limit</th>
            </tr>
          </thead>
          <tbody>
            {doc.upgrades.map((upgrade, i) => {
              const { piece, step, guaranteed, protectedRoll, failGain, limit } = describeUpgrade(upgrade)
              return (
                <tr key={i}>
                  <th scope="row">
                    <div className="enh-item-name">
                      <GearIcon piece={piece} size={32} />
                      <div>
                        <strong>{piece.name}</strong>
                        <small>{stageLabel(piece, step)}</small>
                        <small>
                          {guaranteed ? (
                            'Stack preserved · no repair'
                          ) : (
                            <>
                              {!step.fixed && '+' + failGain + ' per failure · '}
                              {step.durability} durability
                              {step.durability > 0 && upgrade.settings.artisan ? ' · Artisan ×5' : ''}
                            </>
                          )}
                        </small>
                      </div>
                    </div>
                  </th>
                  <td>+{upgrade.settings.stack}</td>
                  <td>{step.pity ? upgrade.pity + ' / ' + step.pity : '—'}</td>
                  <td>{guaranteed ? 'Anvil · 100%' : percent(chanceAt(step, upgrade.settings.stack))}</td>
                  <td>{protectedRoll ? silver(step.cron) : !guaranteed && step.drop ? 'Unprotected' : '—'}</td>
                  <td>{limit}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="enh-hint">
        Add a copy to your {region} upgrade plan. Your existing rows, inventory and prices stay in place. All amounts
        use your regional prices.
      </p>
      {space < count && (
        <p role="alert" className="enh-hint">
          There is room for {space} more upgrades. The plan holds {PLAN_LIMIT}. Remove rows before importing this list.
        </p>
      )}
      {count === 1 && (
        <div className="enh-review-apply stack">
          <p>
            Applying this setup replaces {stageLabel(current, stepFor(current, session.settings.rank))} {current.name}{' '}
            and the current +{session.settings.stack} stack in your {region} simulator. Saved setups and history stay
            intact.
          </p>
          {different && (
            <ChangeOption
              checked={includePity}
              onChange={setPity}
              label={
                'Also replace ' +
                (piece.shared ? 'the shared ' : 'the ') +
                stageLabel(piece, step) +
                ' Agris counter (' +
                currentCounter +
                ' → ' +
                head.pity +
                ')'
              }
            />
          )}
          {different && !includePity && (
            <p className="enh-hint">
              Your counter stays at {currentCounter} / {step.pity}.{' '}
              {local.guaranteed
                ? 'Your next roll is guaranteed by the Ancient Anvil and costs no Crons.'
                : 'Your next roll has a ' +
                  percent(chanceAt(step, head.settings.stack)) +
                  ' chance and costs ' +
                  silver(local.protectedRoll ? step.cron : 0) +
                  ' Crons.'}{' '}
              Attempt limit in your simulator is {local.limit}.
            </p>
          )}
        </div>
      )}
      <div className="enh-footer-actions">
        <Button variant="ghost" onClick={close}>
          Cancel
        </Button>
        <Button disabled={space < count} variant={count === 1 ? 'secondary' : 'primary'} onClick={add}>
          <ListPlus size={16} />
          {count === 1 ? 'Add to plan' : 'Add ' + count + ' upgrades'}
        </Button>
        {count === 1 && (
          <Button variant="primary" onClick={apply}>
            <Check size={16} />
            Apply to simulator
          </Button>
        )}
      </div>
    </div>
  )
}

export function ReviewUpgrade({ upgrade, close }: { upgrade: Upgrade; close: () => void }) {
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      title="Review upgrade"
      className="enh-transfer-modal"
      description="Check the planned roll before replacing your simulator settings or adding a copy to your plan."
    >
      <PlanReview doc={documentFor([upgrade], 'upgrade')} close={close} />
    </Modal>
  )
}

function ImportPlan({ id, close }: { id?: string; close: () => void }) {
  const [value, setValue] = useState('')
  const [share, setShare] = useState(id)
  const [retry, reload] = useState(0)
  const [doc, review] = useState<PlanDocument>()
  const [error, setError] = useState('')
  const [reading, setReading] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const invalid = 'Choose a valid enhancement plan file or a link from this site.'
  useEffect(() => {
    if (share === undefined) return
    if (!shareIdPattern.test(share)) {
      setError('This enhancement link is invalid.')
      return
    }
    const controller = new AbortController()
    setError('')
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15000)])
    api<unknown>('/api/share/' + encodeURIComponent(share), { signal })
      .then((result) => {
        if (controller.signal.aborted) return
        const plan = readShare(result)
        if (!plan) setError('This link does not contain a supported enhancement plan.')
        else review(plan)
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(errorMessage(err))
      })
    return () => controller.abort()
  }, [share, retry])
  function read(text: string) {
    const parsed = readInput(text, window.location.origin)
    if (!parsed) {
      setError(invalid)
      return
    }
    setError('')
    if ('id' in parsed) setShare(parsed.id)
    else review(parsed.doc)
  }
  async function file(file: File) {
    if (file.size > FILE_LIMIT) {
      setError('The file is larger than 32 KB. Choose a single plan export.')
      return
    }
    setReading(true)
    try {
      read(await file.text())
    } catch {
      setError('This file cannot be read. Choose another plan.')
    } finally {
      setReading(false)
    }
  }
  return (
    <Modal
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="enh-transfer-modal"
      title={doc ? 'Review enhancement plan' : 'Import enhancement plan'}
      description="You choose whether to apply this setup or add it to your plan. Opening a link or file makes no changes."
    >
      {doc ? (
        <PlanReview doc={doc} close={close} />
      ) : (
        <div className="stack">
          {share === undefined ? (
            <div className="stack">
              <Input
                label="Plan link or exported JSON"
                value={value}
                maxLength={FILE_LIMIT}
                onChange={(e) => {
                  setValue(e.target.value)
                  setError('')
                }}
                placeholder="Paste an enhancement link or JSON"
              />
              <Input
                hidden
                type="file"
                aria-label="Choose plan JSON file"
                ref={input}
                accept=".json,application/json"
                onChange={(e) => {
                  const selected = e.target.files?.[0]
                  e.target.value = ''
                  if (selected) void file(selected)
                }}
              />
              <div className="row">
                <Button loading={reading} onClick={() => input.current?.click()}>
                  <Upload size={15} />
                  Choose JSON file
                </Button>
                <Button variant="primary" disabled={!value.trim() || reading} onClick={() => read(value)}>
                  Review plan
                </Button>
              </div>
            </div>
          ) : (
            !error && <p role="status">Opening the shared plan…</p>
          )}
          {error && (
            <div className="stack">
              <p role="alert">{error}</p>
              {share !== undefined && (
                <div className="row">
                  {shareIdPattern.test(share) && <Button onClick={() => reload((v) => v + 1)}>Try again</Button>}
                  <Button
                    onClick={() => {
                      setShare(undefined)
                      setError('')
                      setValue('')
                    }}
                  >
                    Choose another plan
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}

export function PlanTransfer({ upgrades, part }: { upgrades: Upgrade[]; part: PlanDocument['part'] }) {
  const [search, update] = useSearchParams()
  const linked = search.has('share')
  const shareId = linked ? (search.getAll('share').length === 1 ? search.get('share')! : '') : undefined
  const [importing, showImport] = useState(false)
  const [sharing, setSharing] = useState(false)
  const [url, setUrl] = useState('')
  const [copied, setCopied] = useState(false)
  const ready = upgrades.length > 0 && upgrades.length <= PLAN_LIMIT
  const close = () => {
    showImport(false)
    if (linked) {
      const params = new URLSearchParams(search)
      params.delete('share')
      update(params, { replace: true })
    }
  }
  async function share() {
    if (!ready || sharing) return
    setSharing(true)
    try {
      const data = documentFor(upgrades, part)
      const result = await json<{ id: string }>('/api/share', { kind: SHARE_KIND, data })
      if (typeof result.id !== 'string' || !shareIdPattern.test(result.id)) throw Error('Missing link')
      const href = new URL('/enhancing-simulator?share=' + result.id, window.location.origin).toString()
      const success = await copyText(href, 'Enhancement link copied')
      setCopied(success)
      setUrl(href)
    } catch (err) {
      toast.error('Could not share the enhancement plan', {
        description: errorMessage(err) + ' You can still export a JSON file.',
      })
    } finally {
      setSharing(false)
    }
  }
  function exportFile() {
    const doc = documentFor(upgrades, part)
    download('enhancement-plan.json', JSON.stringify(doc, null, 2))
  }
  return (
    <>
      <Button onClick={() => showImport(true)}>
        <Import size={16} />
        Import
      </Button>
      <Button
        size="icon"
        aria-label="Download enhancement plan JSON"
        title="Download enhancement plan JSON"
        disabled={!ready}
        onClick={exportFile}
      >
        <Download size={16} />
      </Button>
      <Button
        onClick={() => void share()}
        loading={sharing}
        disabled={!ready}
        title="Create a public link to these settings and Agris counts. Inventory, prices and history stay private."
      >
        {!sharing && <Share2 size={16} />}Share plan
      </Button>
      {(importing || linked) && <ImportPlan key={shareId ?? 'manual'} id={shareId} close={close} />}
      <Modal
        open={!!url}
        onOpenChange={(open) => {
          if (!open) setUrl('')
        }}
        title={copied ? 'Plan link copied' : 'Enhancement link'}
        description="Anyone with this link can review the equipment, settings and Agris counts. Prices, inventory and roll history stay private."
      >
        <Input label="Share link" value={url} readOnly onFocus={(e) => e.currentTarget.select()} />
        <div className="enh-footer-actions">
          <Button asChild variant="ghost">
            <Link to="/settings">Manage links</Link>
          </Button>
          <Button onClick={() => void copyText(url, 'Enhancement link copied')}>
            <ClipboardCopy size={15} />
            Copy link
          </Button>
          <Button variant="primary" onClick={() => setUrl('')}>
            Done
          </Button>
        </div>
      </Modal>
    </>
  )
}
