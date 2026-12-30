import type { ReactNode } from 'react'
import { Pencil } from 'lucide-react'
import clsx from 'clsx'
import { enhanceMark, type Piece } from './equipment'
import { emptySlotUrl, gearItemUrl } from './itemArtwork'

// A planned stone also appears on an empty artifact. The adjacent buttons
// provide the individual names, previews and removal controls.
export function LightstoneMarkers({ stones, artifact }: { stones: readonly number[]; artifact: 0 | 1 }) {
  const first = artifact * 2
  if (!stones[first] && !stones[first + 1]) return null
  return (
    <span className="gp-socket-marks gp-lightstone-marks" aria-hidden>
      {stones[first] ? <i data-socket="1" /> : null}
      {stones[first + 1] ? <i data-socket="2" /> : null}
    </span>
  )
}

export function ArtTile({
  id,
  name,
  slot,
  piece,
  grade,
  silhouette,
  children,
}: {
  id?: number
  name: string
  slot?: string
  piece?: Piece
  grade?: number
  silhouette?: number
  children?: ReactNode
}) {
  return (
    <span className={clsx('gp-art', !id && !piece && 'gp-unfilled')} data-grade={grade} aria-label={name}>
      {id ? (
        <img src={gearItemUrl(id)} alt="" draggable={false} />
      ) : piece ? (
        <Pencil size={16} aria-hidden />
      ) : slot ? (
        <img
          className="gp-empty-art"
          src={silhouette ? gearItemUrl(silhouette) : emptySlotUrl(slot)}
          alt=""
          draggable={false}
        />
      ) : null}
      {enhanceMark(piece) && <b>{enhanceMark(piece)}</b>}
      {piece?.caphras ? <small>{piece.caphras}</small> : null}
      {piece?.cup ? <i className="gp-cup" aria-label="Reformed" /> : null}
      {children}
    </span>
  )
}
