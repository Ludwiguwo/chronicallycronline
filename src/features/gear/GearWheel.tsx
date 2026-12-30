import type { CSSProperties } from 'react'
import { Tooltip } from 'radix-ui'
import { TriangleAlert } from 'lucide-react'
import clsx from 'clsx'
import { Button } from '@/components/ui'
import { type Build } from './build'
import {
  crystalById,
  crystalIconId,
  crystalOrder,
  crystalPositions,
  crystalRarity,
  crystalSlotLabel,
  dawnSlots,
  lockReason,
} from './crystals'
import {
  reforgeName,
  gearGrade,
  pieceByKey,
  pieceIcon,
  pieceLabel,
  pieceStats,
  slotNames,
  slots,
  cupVariant,
  type Slot,
} from './equipment'
import { classEmblemUrl, gearItemUrl } from './itemArtwork'
import { artifactByKey, artifactGrade, stoneById, stoneIconId } from './lightstones'
import { Tip } from './shared'
import { arenaByKey } from './solare'
import { describe } from './stats'
import { ArtTile } from './ArtTile'
import { EquipmentPreview, ArtifactPreview, LifeStonePreview } from './ItemPreview'
import './wheel.css'
export { ArtTile } from './ArtTile'

export const extraNames = {
  book: 'Adventurer’s tome',
  back: 'Back',
  outfit_armor: 'Outfit armor',
  outfit_helmet: 'Outfit helmet',
  outfit_gloves: 'Outfit gloves',
  outfit_shoes: 'Outfit shoes',
}
export type ExtraSlot = keyof typeof extraNames
export type WheelSlot = Slot | ExtraSlot | 'artifact1' | 'artifact2'
type Point = [x: number, y: number, size?: number]
// The reference equipment area is 386 by 399 at full desktop width.
// Keep the two weapon rows and the book/back corners independent of the orbit.
const layout: Record<WheelSlot, Point> = {
  main: [109, 322],
  sub: [228, 322],
  awake: [168, 333],
  helmet: [109, 12],
  chest: [228, 12],
  ring1: [287, 49],
  ring2: [324, 108],
  gloves: [324, 227],
  necklace: [287, 285],
  belt: [51, 285],
  shoes: [14, 227],
  ear1: [51, 49],
  ear2: [14, 108],
  alchemy: [169, 154],
  book: [0, 341],
  back: [337, 341],
  artifact1: [3, 167],
  artifact2: [334, 167],
  outfit_armor: [205, 93, 44],
  outfit_helmet: [136, 93, 44],
  outfit_gloves: [251, 144, 44],
  outfit_shoes: [90, 144, 44],
}
const position = ([x, y, size = 48]: Point): CSSProperties => ({
  left: (x / 386) * 100 + '%',
  top: (y / 399) * 100 + '%',
  width: (size / 386) * 100 + '%',
})
const crystalPattern = Array<number | null>(25).fill(null)
for (const [i, x, y] of crystalPositions) crystalPattern[(y - 1) * 5 + x - 1] = i
const dawnPattern = dawnSlots.map((_, i) => 17 + i)

function MiniCrystals({ build: b, onClick, name }: { build: Build; onClick?: () => void; name?: string }) {
  const count = b.crystals.filter(Boolean).length
  const items = new Map<number, number>()
  for (const slot of crystalOrder) {
    const id = b.crystals[slot]
    if (id) items.set(id, (items.get(id) ?? 0) + 1)
  }
  const dot = (i: number | null, index: number) => {
    if (i === null) return <span key={index} />
    const c = crystalById.get(b.crystals[i])
    const locked = !!lockReason(i, b.gear, b.unlocks)
    return (
      <span
        key={index}
        data-socket={crystalSlotLabel(i, b.unlocks)}
        data-grade={c && crystalRarity(c.id)}
        className={clsx('gp-crystal', locked && 'gp-locked', c && 'gp-filled')}
      />
    )
  }
  const summary = items.size ? (
    <span className="gp-crystal-summary">
      {[...items].map(([id, quantity]) => {
        const c = crystalById.get(id)
        return (
          c && (
            <span key={id} data-grade={crystalRarity(id)}>
              <img src={gearItemUrl(crystalIconId(id))} alt="" width={32} height={32} />
              <span>
                {quantity > 1 && <b>{quantity}x </b>}
                {c.name}
              </span>
            </span>
          )
        )
      })}
    </span>
  ) : (
    'Set up crystals'
  )
  return (
    <Tip item text={summary}>
      <Button className="gp-mini" variant="ghost" aria-label="Crystal preset" disabled={!onClick} onClick={onClick}>
        <span aria-hidden="true">{crystalPattern.map(dot)}</span>
        <span aria-hidden="true">{dawnPattern.map(dot)}</span>
        <small className={count ? '' : 'gp-none'}>{name || (count ? count + ' crystals' : 'None')}</small>
      </Button>
    </Tip>
  )
}

export interface GearWheelProps {
  build: Build
  selected?: WheelSlot
  onSlot?: (slot: Slot) => void
  onExtra?: (slot: ExtraSlot) => void
  onArtifact?: (slot: number) => void
  onStone?: (position: 0 | 1 | 2 | 3) => void
  onClearStone?: (position: number) => void
  onCrystals?: () => void
  onBlessing?: (key: 'sun' | 'moon') => void
  onUnequip?: (slot: WheelSlot) => void
  crystalName?: string
  className?: string
}
export function GearWheel({
  build: b,
  selected,
  onSlot,
  onExtra,
  onArtifact,
  onStone,
  onClearStone,
  onCrystals,
  onBlessing,
  onUnequip,
  crystalName,
  className,
}: GearWheelProps) {
  function tile(slot: WheelSlot) {
    const equipped = slots.includes(slot as Slot)
    const artifact = slot === 'artifact1' ? 0 : slot === 'artifact2' ? 1 : undefined
    const a = artifact === undefined ? undefined : artifactByKey.get(b.artifacts[artifact])
    // The full outfit is a single item. Its three silhouettes repeat its art.
    const decorative = slot.startsWith('outfit_') && slot !== 'outfit_armor'
    const p = equipped ? b.gear[slot as Slot] : b.extras?.[decorative ? 'outfit_armor' : slot]
    const g = pieceByKey.get(p?.key ?? '')
    const name =
      artifact !== undefined
        ? 'Artifact ' + (artifact + 1)
        : equipped
          ? slotNames[slot as Slot]
          : extraNames[slot as ExtraSlot]
    const id = p ? pieceIcon(p, b.cls) : (a?.icon ?? a?.id)
    const label = a?.name ?? pieceLabel(p, b.cls)
    const action =
      artifact !== undefined
        ? onArtifact && (() => onArtifact(artifact))
        : equipped
          ? onSlot && (() => onSlot(slot as Slot))
          : onExtra && (() => onExtra(slot as ExtraSlot))
    const sockets =
      p?.solare?.flatMap((key, socket) => (key ? [{ name: arenaByKey.get(key)!.name, socket }] : [])) ??
      p?.reforges?.map((key, i) => ({ name: reforgeName(key), socket: p.reforgeSlots?.[i] ?? i })) ??
      []
    const item = p?.cup && g ? (cupVariant.get(g.key) ?? g) : g
    const detail = p && !item ? describe(pieceStats(p, b.cls)) : ''
    const preview =
      item && p ? (
        <EquipmentPreview item={item} piece={p} build={b} slot={equipped ? (slot as Slot) : undefined} />
      ) : a ? (
        <ArtifactPreview item={a} />
      ) : undefined
    return (
      <Tip
        key={slot}
        item={!!preview}
        text={
          preview ?? (
            <>
              <b>
                {name}
                {p ? ' · ' + label : ''}
              </b>
              {detail && <div>{detail}</div>}
              {onUnequip && p && <small>Right-click to remove</small>}
            </>
          )
        }
      >
        <Button
          variant="ghost"
          aria-label={name + ' · ' + label}
          aria-pressed={selected === slot}
          data-slot={slot}
          disabled={!action || decorative}
          style={position(layout[slot])}
          className={clsx('gp-slot', decorative && 'gp-ornament')}
          onContextMenu={(e) => {
            if (!decorative && onUnequip && (p || a)) {
              e.preventDefault()
              onUnequip(slot)
            }
          }}
          onKeyDown={(e) => {
            if (!decorative && onUnequip && (e.key === 'Delete' || e.key === 'Backspace') && (p || a)) {
              e.preventDefault()
              onUnequip(slot)
            }
          }}
          onClick={action}
        >
          <ArtTile
            id={id}
            name={label}
            slot={slot}
            piece={p}
            grade={gearGrade(g, b.cls) ?? (a ? artifactGrade(a) : undefined)}
          >
            {sockets.length > 0 && (
              <span className="gp-reforges">
                {sockets.map(({ name, socket }) => (
                  <i key={socket} data-socket={socket + 1} aria-label={'Crystal Slot ' + (socket + 1) + ' · ' + name} />
                ))}
              </span>
            )}
          </ArtTile>
        </Button>
      </Tip>
    )
  }
  return (
    <Tooltip.Provider delayDuration={260}>
      <div className={clsx('gp-wheel', className)} role="group" aria-label="Equipment slots">
        <div className="gp-orbit" />
        <img className="gp-emblem" alt={b.cls} src={classEmblemUrl(b.cls)} draggable={false} />
        <div className="gp-blessings">
          {(['sun', 'moon'] as const).map((key) => {
            const label = key === 'sun' ? 'Warm Sun · AP +1' : 'Soft Moon · DP +1'
            const hint =
              key === 'moon' ? (
                <>
                  <strong>{label}</strong>
                  <div>The channel bonus can fail to apply in game. Check your displayed DP before including it.</div>
                </>
              ) : (
                label
              )
            return (
              <Tip key={key} text={hint}>
                <Button
                  variant="ghost"
                  aria-label={label}
                  disabled={!onBlessing}
                  aria-pressed={!!b.blessings?.[key]}
                  onClick={() => onBlessing?.(key)}
                >
                  <img alt="" src={'/gear/' + key + '.png'} />
                  {key === 'moon' && (
                    <TriangleAlert aria-hidden className="gp-moon-warning" size={13} strokeWidth={2.5} />
                  )}
                </Button>
              </Tip>
            )
          })}
        </div>
        {(Object.keys(layout) as WheelSlot[]).map(tile)}
        {b.stones.map((id, i) => {
          const stone = stoneById[id]
          if (!stone) return null
          return (
            <Tip key={i} item text={<LifeStonePreview id={id} inactive={!b.artifacts[Math.floor(i / 2)]} />}>
              <Button
                className="gp-stone"
                style={position([i < 2 ? 55 : 309, 167 + (i % 2) * 25, 21])}
                variant="ghost"
                disabled={!onStone}
                onContextMenu={(e) => {
                  if (onClearStone) {
                    e.preventDefault()
                    onClearStone(i)
                  }
                }}
                onKeyDown={(e) => {
                  if (onClearStone && (e.key === 'Backspace' || e.key === 'Delete')) {
                    e.preventDefault()
                    onClearStone(i)
                  }
                }}
                aria-label={'Lightstone ' + (i + 1) + ' · ' + stone.name}
                onClick={() => onStone?.(i as 0 | 1 | 2 | 3)}
              >
                <img alt="" src={gearItemUrl(stoneIconId(id))} />
              </Button>
            </Tip>
          )
        })}
        <MiniCrystals build={b} onClick={onCrystals} name={crystalName} />
      </div>
    </Tooltip.Provider>
  )
}
export default GearWheel
