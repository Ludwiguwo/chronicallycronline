import type {ReactNode} from 'react'
import {Pencil} from 'lucide-react'
import clsx from 'clsx'
import {enhanceMark,type Piece} from './equipment'
import {emptySlotUrl,gearItemUrl} from './itemArtwork'

export function ArtTile({id,name,slot,piece,grade,children}:{id?:number;name:string;slot?:string;piece?:Piece;grade?:number;children?:ReactNode}){
  return <span className={clsx('gp-art',!id&&!piece&&'gp-unfilled')} data-grade={grade} aria-label={name}>
    {id ? <img src={gearItemUrl(id)} alt="" draggable={false}/> :
      piece ? <Pencil size={16} aria-hidden/> : slot ? <img className="gp-empty-art" src={emptySlotUrl(slot)} alt="" draggable={false}/> : null}
    {enhanceMark(piece)&&<b>{enhanceMark(piece)}</b>}
    {piece?.caphras ? <small>{piece.caphras}</small> : null}
    {piece?.cup ? <i className="gp-cup" aria-label="Reformed"/> : null}
    {children}
  </span>
}
