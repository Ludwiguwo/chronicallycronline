import { useState, type Dispatch, type SetStateAction } from 'react'
import { ClipboardCopy, Download, Gem, PackageOpen, PencilLine } from 'lucide-react'
import { Button, ItemIcon, Modal, Select } from '@/components/ui'
import { copyText } from '@/lib/clipboard'
import { download } from '@/lib/download'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { PriceInput, PriceStatus, type PriceBook } from './market'
import { planPricing, STOCK_LIMIT, type Plan, type shoppingList } from './planning'
import { materials } from './prices'
import { Figure, NumberField } from './shared'

const choices = [
  { value: 'auto', label: 'Automatic' },
  { value: 'craft', label: 'Ingredients' },
  { value: 'price', label: 'Finished item' },
]

type Cart = ReturnType<typeof shoppingList>

function exportShopping(cart: Cart) {
  const header = ['Material', 'Required', 'Owned', 'Used', 'Craft', 'Obtain', 'Unit price', 'Silver']
  const rows = cart.rows.map((row) => [
    materials[row.key].name,
    row.required,
    row.owned,
    row.used,
    row.craft,
    row.purchase,
    row.unit,
    row.spent,
  ])
  const csv = [header, ...rows]
    .map((row) => row.map((cell) => '"' + String(cell ?? '').replaceAll('"', '""') + '"').join(','))
    .join('\r\n')
  download('enhancement-materials.csv', '\uFEFF' + csv, 'text/csv;charset=utf-8')
}

function copyShopping(cart: Cart) {
  const lines = cart.rows
    .filter((row) => row.purchase > 0)
    .map((row) => 'Obtain ' + silver(row.purchase) + ' × ' + materials[row.key].name)
  for (const row of [...cart.rows].reverse())
    if (row.craft > 0) lines.push('Craft ' + silver(row.craft) + ' × ' + materials[row.key].name)
  lines.push('Silver needed · ' + silver(cart.cost) + (cart.missing.length ? ' (partial estimate)' : ''))
  return copyText(lines.join('\n'), 'Shopping list copied')
}

export function MaterialList({
  cart,
  plan,
  save,
  book,
}: {
  cart: Cart
  plan: Plan
  save: Dispatch<SetStateAction<Plan>>
  book: PriceBook
}) {
  const [edit, setEdit] = useState<string>()
  const [cron] = useSaved('enhance.cron', { owned: 0 })
  function stock(key: string, n: number) {
    save((previous) => {
      const inventory = { ...previous.inventory }
      if (n === 0) delete inventory[key]
      else inventory[key] = n
      return { ...previous, inventory }
    })
  }
  function source(key: string, choice: string) {
    save((previous) => {
      const next = { ...previous.source }
      if (choice === 'price' || choice === 'craft') next[key] = choice
      else delete next[key]
      return { ...previous, source: next }
    })
  }
  return (
    <section className="panel enh-reference">
      <div className="enh-section-head">
        <h2>
          <PackageOpen size={18} />
          Material shopping list
        </h2>
        <div className="row">
          <Button size="sm" onClick={() => void copyShopping(cart)}>
            <ClipboardCopy size={15} />
            Copy list
          </Button>
          <Button size="sm" onClick={() => exportShopping(cart)}>
            <Download size={15} />
            CSV
          </Button>
        </div>
      </div>
      <div className="enh-legend">
        <span>
          Owned items are used once across all selected upgrades. Automatic uses a manually priced finished item first,
          then its ingredients.
        </span>
        {cron.owned > 0 && plan.inventory.cron !== cron.owned && cart.rows.some((r) => r.key === 'cron') && (
          <Button size="sm" onClick={() => stock('cron', cron.owned)}>
            Set owned Crons to {silver(cron.owned)} from Cron calculator
          </Button>
        )}
      </div>
      <div className="table-scroll enh-table-wrap">
        <table className="data-table enh-table enh-material-table">
          <thead>
            <tr>
              <th>Material</th>
              <th>Required</th>
              <th>Owned</th>
              <th>Use</th>
              <th>Craft</th>
              <th>Obtain</th>
              <th>Unit price</th>
              <th>Silver</th>
            </tr>
          </thead>
          <tbody>
            {cart.rows.map((row) => {
              const key = row.key,
                material = materials[key]
              const crafted = material.recipe
                ? planPricing({ ...plan.source, [key]: 'craft' }, book.manual, book.market).get(key)
                : undefined
              return (
                <tr key={key}>
                  <th scope="row">
                    <div className="enh-item-name">
                      {material.item || key === 'cron' ? (
                        <ItemIcon id={material.item ?? 16080} size={29} />
                      ) : (
                        <Gem size={18} aria-hidden />
                      )}
                      <div>
                        <strong>{material.name}</strong>
                        {material.recipe && (
                          <>
                            <small>
                              {Object.entries(material.recipe)
                                .map(([id, count]) => count + ' × ' + materials[id].name)
                                .join(' + ')}
                            </small>
                            <div className="row enh-sourcing">
                              <Select
                                aria-label={'Source for ' + material.name}
                                value={plan.source[key] ?? 'auto'}
                                options={choices}
                                onChange={(choice) => source(key, choice)}
                              />
                              <small>
                                Ingredients <Figure n={crafted?.value} partial={!!crafted?.missing.length} /> · Finished{' '}
                                <Figure n={book.manual[key]} />
                              </small>
                            </div>
                          </>
                        )}
                      </div>
                    </div>
                  </th>
                  <td>{silver(row.required)}</td>
                  <td>
                    <NumberField
                      label={'Owned ' + material.name}
                      hideLabel
                      value={row.owned}
                      max={STOCK_LIMIT}
                      onChange={(n) => stock(key, n)}
                    />
                  </td>
                  <td>{silver(row.used)}</td>
                  <td>{silver(row.craft)}</td>
                  <td className={row.purchase ? 'enh-warn' : ''}>{silver(row.purchase)}</td>
                  <td>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={'Edit ' + material.name + ' price'}
                      onClick={() => setEdit(key)}
                    >
                      {row.unit == null ? (
                        'Set price'
                      ) : (
                        <Figure
                          n={row.unit}
                          partial={!!material.recipe && row.craft > 0 && !!crafted?.missing.length}
                        />
                      )}
                      <PencilLine size={12} />
                    </Button>
                  </td>
                  <td>{row.spent == null ? <span className="enh-warn">Unpriced</span> : <Figure n={row.spent} />}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="enh-table-footer">
        <div>
          {!!cart.missing.length && (
            <p className="enh-warn" role="status">
              * Missing price for {cart.missing.map((id) => materials[id].name).join(', ')}.
            </p>
          )}
          <p>
            Silver counts only items to obtain. Crafted products are charged through their ingredients. Prices are
            estimates and availability varies.
          </p>
          {cart.rows.some((r) => r.key === 'tuvalaCopy') && (
            <p>Tuvala repairs require matching pieces. Count only usable copies in your inventory.</p>
          )}
        </div>
        <PriceStatus book={book} />
      </div>
      {edit && (
        <Modal
          title="Edit unit price"
          description={
            'This price is saved for all enhancement tools in ' +
            book.region +
            '. Enter zero for a free item, or clear the field for the default.'
          }
          open
          onOpenChange={(v) => {
            if (!v) setEdit(undefined)
          }}
          className="enh-price-modal"
        >
          <PriceInput id={edit} book={book} />
          {materials[edit].recipe && (
            <p className="enh-hint">
              Finished item needs a manual price. Leaving this field blank marks that item as unpriced. Automatic uses
              the ingredient cost when the field is blank.
            </p>
          )}
          <div className="enh-footer-actions">
            <Button variant="primary" onClick={() => setEdit(undefined)}>
              Done
            </Button>
          </div>
        </Modal>
      )}
    </section>
  )
}
