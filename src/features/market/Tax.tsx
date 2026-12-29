import { useState } from 'react'
import NumberFlow from '@number-flow/react'
import { Info } from 'lucide-react'
import { Button, Check, Modal, Select } from '@/components/ui'
import { useSaved } from '@/lib/state'
import { silver } from '@/lib/format'
import { sale, standardTax, type TaxSettings } from './math'
import { percent, tone } from './model'
import { Amount, Stat, type TaxSeed } from './common'

const fameOptions = [
  { value: '0', label: 'None' },
  { value: '0.5', label: '1,000 – 3,999 · +0.5%' },
  { value: '1', label: '4,000 – 6,999 · +1%' },
  { value: '1.5', label: '7,000+ · +1.5%' },
]
export default function Tax({ seed, close }: { seed: TaxSeed; close: () => void }) {
  const [settings, save] = useSaved<TaxSettings>('market.tax', standardTax)
  const [quantity, setQuantity] = useState(seed.quantity ?? 1)
  const [price, setPrice] = useState(seed.price)
  const [cost, setCost] = useState(0)
  const result = sale(price, quantity, cost, settings)
  const update = (patch: Partial<TaxSettings>) => save({ ...settings, ...patch })
  const custom = settings.customRate !== null
  return (
    <Modal
      title="Market tax & profit"
      description={seed.name ?? 'Estimate the silver you’ll collect from a sale.'}
      open
      onOpenChange={(v) => {
        if (!v) close()
      }}
      className="mk-dialog mk-tax"
    >
      <div className="stack">
        <div className="mk-fields mk-tax-inputs">
          <Amount label="Sale price per item" value={price} onChange={setPrice} max={1e13} />
          <Amount label="Cost per item" value={cost} onChange={setCost} max={1e13} />
          <Amount label="Quantity" value={quantity} min={1} max={1e9} onChange={setQuantity} />
        </div>
        <div className="mk-tax-settings">
          <div className="mk-between">
            <Check
              checked={settings.valuePack}
              disabled={custom}
              label="Value Pack (+30%)"
              onChange={(valuePack) => update({ valuePack })}
            />
            <Check checked={custom} label="Custom payout" onChange={(v) => update({ customRate: v ? 100 : null })} />
          </div>
          {custom ? (
            <Amount
              decimal
              label="Payout (% of gross)"
              min={0.01}
              max={100}
              value={settings.customRate!}
              onChange={(customRate) => update({ customRate })}
            />
          ) : (
            <div className="mk-fields">
              <Select
                label="Family fame"
                value={String(settings.fame)}
                options={fameOptions}
                onChange={(v) => update({ fame: Number(v) })}
              />
              <Amount
                label="Other collection bonus (%)"
                decimal
                max={50}
                value={settings.bonus}
                onChange={(bonus) => update({ bonus })}
              />
            </div>
          )}
        </div>
        {result ? (
          <div className="mk-breakdown">
            <div>
              <span>Gross sale</span>
              <strong>{silver(result.gross)}</strong>
            </div>
            <div>
              <span>Market tax ({Number(((1 - result.rate) * 100).toFixed(3))}%)</span>
              <strong className="mk-down">−{silver(result.fees)}</strong>
            </div>
            <div>
              <span>Collected silver</span>
              <strong className="mk-gold">{silver(result.net)}</strong>
            </div>
            <div>
              <span>Acquisition cost</span>
              <strong>−{silver(result.cost)}</strong>
            </div>
            <div className="mk-total">
              <span>Profit</span>
              <strong className={tone(result.profit)}>
                <NumberFlow value={result.profit} locales="en-US" />
              </strong>
            </div>
            <section className="mk-stats">
              <Stat label="Margin">{percent(result.margin)}</Stat>
              <Stat label="Return on cost">{percent(result.roi)}</Stat>
              <Stat label="Break-even each">{silver(result.breakEven)}</Stat>
            </section>
          </div>
        ) : (
          <p className="mk-warning" role="alert">
            Use a smaller quantity or price so the total can be calculated exactly.
          </p>
        )}
        <p className="mk-note mk-with-icon">
          <Info size={15} />
          <span>
            Standard sales pay 65% before collection bonuses. Use custom payout for special cases such as direct Pearl
            Shop purchases. Margin uses collected silver.
          </span>
        </p>
        <div className="mk-between">
          <Button variant="ghost" onClick={() => save(standardTax)}>
            Reset tax settings
          </Button>
          <Button variant="primary" onClick={close}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  )
}
