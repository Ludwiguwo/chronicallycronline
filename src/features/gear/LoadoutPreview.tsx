import { ArtTile } from './ArtTile'
import { Heading, SetEffect } from './ItemPreview'
import { MarketPreview } from './MarketPreview'
import { equipmentLines } from './EquipmentStats'
import { crystalHeading, crystalLines } from './crystalPicker'
import { crystalIconId, crystalRarity, crystalSetPreview, type Crystal } from './crystals'
import { buffLabel, type Buff } from './consumables'
import { buffIconUrl } from './loadoutArtwork'

type CrystalPreviewProps = {
  item: Crystal
  active: number[]
  slot?: number
  price?: number
  reason?: string
}
export function CrystalPreview({ item, active, slot, price, reason }: CrystalPreviewProps) {
  const grade = crystalRarity(item.id)
  const proposed = slot === undefined || reason ? active : active.toSpliced(slot, 1, item.id)
  return (
    <span className="gp-life-preview gp-item-preview gp-crystal-preview" data-grade={grade}>
      <Heading
        name={item.name}
        kind={crystalHeading(item).toUpperCase()}
        art={<ArtTile name={item.name} id={crystalIconId(item.id)} grade={grade} />}
      />
      {crystalLines(item.id).map((line, i) => (
        <span key={i}>
          {line.label}
          <b>{line.amount}</b>
        </span>
      ))}
      {crystalSetPreview(item.id, proposed).map((set) => (
        <SetEffect key={set.size} {...set} signed={false} />
      ))}
      {reason && <small className="gl-warning">{reason}</small>}
      {item.id > 0 && <MarketPreview id={item.id} fallback={price} />}
    </span>
  )
}
const number = (n: number) => Math.round(n).toLocaleString('en-US')
export function BuffPreview({
  item,
  price,
  duration,
  replace,
}: {
  item: Buff
  price?: number
  duration: number
  replace?: string
}) {
  const grade = item.rarity ?? 1
  const name = buffLabel(item)
  return (
    <span className="gp-life-preview gp-item-preview gp-buff-preview" data-grade={grade}>
      <span className="gp-life-preview-name gp-life-preview-stats">
        <strong>{name}</strong>
        <small>{(item.section ?? item.group).toUpperCase()}</small>
        <span className="gp-life-preview-numbers">
          <span className="gp-art" data-grade={grade}>
            <img src={buffIconUrl(item.id)} alt="" />
          </span>
          <span className="gp-buff-time">
            <span>
              Duration <b>{duration >= 1 ? duration + ' min' : Math.round(duration * 60) + ' sec'}</b>
            </span>
            {duration > 0 && price !== undefined && (
              <span>
                Hourly cost <b>{number((price * 60) / duration)}</b>
              </span>
            )}
          </span>
        </span>
      </span>
      {equipmentLines(item.stats, false).map((line) => (
        <span key={line.key}>
          {line.label}
          <b>{line.amount.replace(' LT', 'LT')}</b>
        </span>
      ))}
      {item.detail && <small>{item.detail}</small>}
      {replace && <small className="gl-warning">Replaces {replace}</small>}
      {item.id > 0 && <MarketPreview id={item.id} fallback={price} />}
    </span>
  )
}
