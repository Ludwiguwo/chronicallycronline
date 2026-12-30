import {useEffect,useState} from 'react'
import {api} from '@/lib/api'
import {useRegion} from '@/lib/state'

type Quote={id:number;currentStock:number;basePrice:number}
type PreviewQuote={key:string;value?:Quote}
const quotes=new Map<string,{expires:number;result:Promise<PreviewQuote>}>()
// Radix renders an accessible copy of the tooltip. Share one request, and
// cache by region so a quick pass over the picker doesn't reload each quote.
function getQuote(region:string,id:number){
  const key=region+':'+id
  const cached=quotes.get(key)
  if(cached&&cached.expires>Date.now())return cached.result
  const result=api<{data:Quote[]}>('/api/market/variants?region='+region+'&ids='+id)
    .then(({data})=>({key,value:data.find(row=>row.id===id&&row.basePrice>0)}))
    .catch(()=>{quotes.delete(key);return {key}})
  if(quotes.size>=256)quotes.delete(quotes.keys().next().value!)
  quotes.set(key,{expires:Date.now()+120000,result})
  return result
}
export function MarketPreview({id, fallback}:{id:number; fallback?:number}){
  const region=useRegion()
  const [quote,setQuote]=useState<PreviewQuote>()
  useEffect(()=>{
    if(id<=0)return
    let live=true
    const timer=setTimeout(()=>{getQuote(region,id).then(q=>{if(live)setQuote(q)})},110)
    return ()=>{live=false;clearTimeout(timer)}
  },[region,id])
  const value=quote?.key===region+':'+id ? quote.value : undefined
  const basePrice=value?.basePrice??fallback
  const currentStock=value?.currentStock
  if(!basePrice)return null
  return <span className="gp-preview-market">
    <span>Price<b>{basePrice.toLocaleString('en-US')}</b></span>
    {currentStock!==undefined&&Number.isSafeInteger(currentStock)&&<span>Stock<b>{currentStock.toLocaleString('en-US')}</b></span>}
  </span>
}
