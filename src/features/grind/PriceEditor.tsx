import { useState, type FormEvent } from 'react'
import { Calculator, Plus, Save, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, ItemIcon, Modal, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { dateLabel, Field, Reference } from './common'
import { componentTemplate, type NamedDrop, type PriceCatalog, type RecipeGuide } from './dropCatalog'
import { DropPicker } from './DropPicker'
import { priceRuleSchema, recipeEstimate, type PriceFormula, type PriceRule, type PriceTerm } from './dropModel'
import type { Region } from './session'

const emptyTerm = (): PriceTerm => ({ item: '', id: 0, units: 1, price: 0 })
const emptyFormula = (): PriceFormula => ({ method: 'component', quantity: 1, fees: 0, terms: [emptyTerm()] })
const valueOf = (amount: number | bigint) => amount.toLocaleString('en-US')

type PickerProps = { market: PriceCatalog; loading: boolean; extras: NamedDrop[] }
function DropInput({
  label,
  drop,
  onChange,
  onPick,
  ...picker
}: PickerProps & {
  label: string
  drop: NamedDrop
  onChange: (drop: NamedDrop) => void
  onPick: (drop: NamedDrop) => void
}) {
  return (
    <div className="gr-price-input">
      <ItemIcon id={drop.id} size={36} />
      <Input
        label={label}
        placeholder="Item name"
        required
        maxLength={96}
        value={drop.item}
        onChange={(event) => onChange({ item: event.target.value, id: 0 })}
      />
      <DropPicker {...picker} onPick={onPick}>
        <Button size="icon" aria-label={'Search for ' + label.toLowerCase()} title="Search items">
          <Search size={16} />
        </Button>
      </DropPicker>
    </div>
  )
}

function FormulaEditor({
  formula,
  onChange,
  ...picker
}: PickerProps & { formula: PriceFormula; onChange: (next: PriceFormula) => void }) {
  const { method, terms, fees, quantity } = formula
  const component = method === 'component'
  const patch = (fields: Partial<PriceFormula>) => onChange({ ...formula, ...fields })
  const update = (index: number, fields: Partial<PriceTerm>) =>
    patch({ terms: terms.map((row, i) => (i === index ? { ...row, ...fields } : row)) })
  const result = recipeEstimate(formula)
  return (
    <>
      <div className="gr-formula-settings">
        <Select
          label="What are you valuing?"
          value={method}
          onChange={(v) => patch({ method: v === 'batch' ? 'batch' : 'component' })}
          options={[
            { value: 'component', label: 'A material in a recipe' },
            { value: 'batch', label: 'The finished product' },
          ]}
        />
        <Field
          label={component ? 'Drop units used' : 'Units produced'}
          required
          min={1}
          max={1e6}
          value={quantity}
          onChange={(quantity) => patch({ quantity })}
        />
        <Field label="Extra costs per batch" value={fees} max={1e13} onChange={(fees) => patch({ fees })} />
      </div>
      <div className="gr-caption">
        {component
          ? 'Subtract the other materials and costs from the output value, then divide by the number of drop units used.'
          : 'Add material prices and costs, then divide by the number of units produced.'}{' '}
        Enter gross prices before market tax.
      </div>
      <div className="gr-term-list">
        {terms.map((row, i) => {
          const output = component && i === 0
          const title = output ? 'Recipe output' : 'Material ' + (i + (component ? 0 : 1))
          const base = picker.market.match(row)
          const useQuote = (drop: NamedDrop) => update(i, { quote: undefined, ...picker.market.term(drop, row.units) })
          return (
            <div key={i} className="gr-term">
              <DropInput
                {...picker}
                label={title}
                drop={row}
                onChange={(drop) => update(i, { ...drop, quote: undefined, price: 0 })}
                onPick={useQuote}
              />
              <Field
                label="Quantity"
                aria={title + ' quantity'}
                required
                min={1}
                max={1e6}
                value={row.units}
                onChange={(units) => update(i, { units })}
              />
              <Field
                label="Unit price"
                aria={title + ' unit price'}
                min={1}
                required
                max={1e13}
                value={row.price}
                onChange={(price) => update(i, { price, quote: undefined })}
              />
              <Button
                size="icon"
                variant="ghost"
                aria-label={'Remove ' + title.toLowerCase()}
                disabled={output || terms.length === 1}
                onClick={() => patch({ terms: terms.filter((_, index) => index !== i) })}
              >
                <Trash2 size={15} />
              </Button>
              <div className="gr-quote-info row gr-caption">
                <span>
                  {row.quote
                    ? 'Market · ' + row.quote.source + ' · ' + dateLabel(row.quote.asOf, true)
                    : 'Manual price'}
                </span>
                {!!base?.basePrice &&
                  (!row.quote || row.quote.asOf !== picker.market.quote?.asOf || row.price !== base.basePrice) && (
                    <Button size="sm" variant="ghost" onClick={() => useQuote(row)}>
                      Use market · {silver(base.basePrice)}
                    </Button>
                  )}
                {row.price > 0 && row.units > 0 && (
                  <b>
                    {component && !output ? '− ' : ''}
                    {Number.isSafeInteger(row.units) && Number.isSafeInteger(row.price)
                      ? valueOf(BigInt(row.units) * BigInt(row.price))
                      : '—'}{' '}
                    silver
                  </b>
                )}
              </div>
            </div>
          )
        })}
      </div>
      <div className="row">
        <Button size="sm" disabled={terms.length >= 8} onClick={() => patch({ terms: [...terms, emptyTerm()] })}>
          <Plus size={14} />
          Add material
        </Button>
        <span className="gr-caption">Enter up to eight items. Each price is saved as shown.</span>
      </div>
      <div className="gr-formula-result" role="status">
        <div className="gr-between">
          <h3>
            <Calculator size={16} />
            Estimated unit price
          </h3>
          <strong className="gr-gold">{result ? silver(result.price) + ' silver' : '—'}</strong>
        </div>
        {result ? (
          <>
            <p>
              (
              {terms.map((t, i) => (
                <span key={i}>
                  {i ? (component ? ' − ' : ' + ') : ''}
                  {silver(t.units)} × {silver(t.price)}
                </span>
              ))}
              {fees > 0 ? (component ? ' − ' : ' + ') + silver(fees) : ''}) ÷ {silver(quantity)}
            </p>
            <div className="gr-caption">
              {valueOf(result.total)} silver per batch · Rounded down to whole silver
              {result.remainder ? ' · ' + valueOf(result.remainder) + ' remaining per batch' : ''}
            </div>
          </>
        ) : (
          <span className="gr-caption">
            Enter each price and quantity. The estimate must be at least one silver per unit.
          </span>
        )}
      </div>
    </>
  )
}

export function PriceEditor({
  region,
  rule,
  guide,
  onSave,
  close,
  ...picker
}: PickerProps & {
  region: Region
  rule: PriceRule
  guide?: RecipeGuide
  onSave: (row: PriceRule) => boolean
  close: () => void
}) {
  const isNew = !rule.updatedAt
  const [target, setTarget] = useState<NamedDrop>({ item: rule.item, id: rule.id })
  const [kind, setKind] = useState(guide ? 'recipe' : rule.kind)
  const [enabled, setEnabled] = useState(rule.enabled)
  const [price, setPrice] = useState(rule.kind === 'manual' ? rule.price : 0)
  const [formula, setFormula] = useState(() =>
    guide ? componentTemplate(guide, picker.market).formula : rule.kind === 'recipe' ? rule.formula : emptyFormula(),
  )
  const [discard, setDiscard] = useState(false)
  const base = picker.market.match(target)
  const draft = {
    ...target,
    key: rule.key,
    enabled,
    updatedAt: rule.updatedAt,
    ...(kind === 'recipe' ? { kind, formula } : { kind, price }),
  }
  const dirty =
    rule.item !== target.item ||
    rule.id !== target.id ||
    rule.enabled !== enabled ||
    rule.kind !== kind ||
    (rule.kind === 'manual' ? rule.price !== price : JSON.stringify(rule.formula) !== JSON.stringify(formula))
  function dismiss() {
    if (dirty) setDiscard(true)
    else close()
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const result = priceRuleSchema.safeParse({ ...draft, updatedAt: Date.now() })
    if (!result.success) {
      toast.error(result.error.issues[0].message)
      return
    }
    if (onSave(result.data)) close()
  }
  return (
    <>
      <Modal
        open
        onOpenChange={(state) => !state && dismiss()}
        title={isNew ? 'Add custom price' : 'Edit custom price'}
        className="gr-dialog gr-price-editor"
      >
        <form className="stack" onSubmit={submit}>
          <div className="gr-between">
            <Tabs
              aria-label="Pricing method"
              value={kind}
              onChange={(v) => setKind(v === 'recipe' ? 'recipe' : 'manual')}
              options={[
                { value: 'manual', label: 'Manual price' },
                { value: 'recipe', label: 'Recipe estimate' },
              ]}
            />
            <Switch label={'Active in ' + region} checked={enabled} onChange={setEnabled} />
          </div>
          <div className="gr-price-target">
            <DropInput {...picker} drop={target} label="Drop name" onChange={setTarget} onPick={setTarget} />
            <Field
              label="Item ID (optional)"
              max={999999999}
              value={target.id}
              onChange={(id) => setTarget({ ...target, id })}
            />
            {kind === 'manual' && (
              <Field label="Silver per unit" required min={1} max={1e13} value={price} onChange={setPrice} />
            )}
          </div>
          <div className="gr-caption">
            {target.id ? 'Matches item #' + target.id + ' first.' : 'Matches the full item name.'}{' '}
            {base?.basePrice ? (
              <>
                {region} market · {base.name} · {silver(base.basePrice)} silver each
              </>
            ) : picker.loading ? (
              'Loading market quotes…'
            ) : (
              'No matching market quote.'
            )}
          </div>
          {kind === 'recipe' && (
            <>
              {guide && (
                <div className="gr-guide-intro">
                  <b>Starting recipe · {guide.method}</b>
                  <p>
                    {guide.units} × {guide.item} → {guide.outputUnits ?? 1} × {guide.output}
                  </p>
                  {guide.note && <p className="gr-caption">{guide.note}</p>}
                  {!isNew && <p className="gr-gold">Saving will replace your previous price with this estimate.</p>}
                  <Reference citation={guide.citation}>Pearl Abyss · {guide.date}</Reference>
                </div>
              )}
              <FormulaEditor {...picker} formula={formula} onChange={setFormula} />
            </>
          )}
          <div className="gr-caption">
            New drops use active prices. The journal applies any market deductions separately. Saved runs keep their
            original values.
          </div>
          <div className="gr-between">
            <Button variant="ghost" onClick={dismiss}>
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              <Save size={16} />
              Save price
            </Button>
          </div>
        </form>
      </Modal>
      <Modal
        open={discard}
        onOpenChange={setDiscard}
        title="Discard price changes?"
        description="Your previous saved prices will stay in place."
      >
        <div className="row">
          <Button onClick={() => setDiscard(false)}>Keep editing</Button>
          <Button variant="danger" onClick={close}>
            Discard changes
          </Button>
        </div>
      </Modal>
    </>
  )
}
