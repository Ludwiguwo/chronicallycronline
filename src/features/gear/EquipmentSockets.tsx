import {type Piece,type Gear,reforgeName,reforgeRows,reforgeBonus,reforgeIcon} from './equipment'
import {arenaChoices,arenaIconId,arenaByKey} from './solare'
import {ArtTile} from './GearWheel'
import {ItemSelector, type ItemChoice} from './ItemSelector'
import {Effects,Section} from './EquipmentStats'
import {describe} from './stats'

const reforges:ItemChoice[]=Array.from({length:reforgeRows.length*2},(_,i)=>{
  const id=reforgeRows.length*2-1-i
  return {key:String(id),name:reforgeName(id),icon:reforgeIcon(id),grade:id>=11?6:5,keywords:describe(reforgeBonus(id))}
})
const none={key:'none',name:'None'}
export function EquipmentSockets({piece,item,save}:{piece:Piece;item:Gear;save:(p:Piece)=>void}){
  const arena=item.name.startsWith('[AoS]')
  const slots=arena?2:5
  const values=Array<number|undefined>(slots).fill(undefined)
  if(arena)piece.solare?.forEach((id,i)=>values[i]=id||undefined)
  else piece.reforges?.forEach((id,i)=>values[piece.reforgeSlots?.[i]??i]=id)
  const options=arena?arenaChoices(item.type).map(c=>({key:String(c.key),name:c.name,icon:arenaIconId(c.key),grade:5,keywords:describe(c.stats)})):reforges
  const change=(i:number,value:string)=>{
    const next=values.toSpliced(i,1,value==='none'?undefined:Number(value))
    if(arena)save({...piece,solare:[next[0]??0,next[1]??0]})
    else {
      const pairs=next.flatMap((id,index)=>id===undefined?[]:[{index,id}])
      const {reforges,reforgeSlots,...rest}=piece
      save({...rest,...(pairs.length?{reforges:pairs.map(p=>p.id)}:{}),
        ...(pairs.some((p,i)=>p.index!==i)?{reforgeSlots:pairs.map(p=>p.index)}:{})})
    }
  }
  return <Section title="Crystal Slot" right={values.filter(n=>n!==undefined).length+' / '+slots}>
    <div className="gp-sockets">
      {values.map((id,i)=>{
        const list=options.filter(o=>arena||!values.some((v,j)=>v!==undefined&&i!==j&&v%11===Number(o.key)%11))
        const current=options.find(o=>o.key===String(id))
        return <ItemSelector key={i} small current={current} label={'Crystal Slot '+(i+1)} options={[...list,none]}
          onChange={v=>change(i,v)} onRemove={()=>change(i,'none')}
          artwork={<ArtTile id={current?.icon} name={current?.name??'Empty socket'} grade={current?.grade}/>}/>
      })}
    </div>
    {values.map((id,i)=>id===undefined?null:<div className="gp-socket-effect" key={i}>
      <span>Crystal Slot {i+1}</span><Effects stats={arena?arenaByKey.get(id)?.stats??{}:reforgeBonus(id)}/>
    </div>)}
  </Section>
}
