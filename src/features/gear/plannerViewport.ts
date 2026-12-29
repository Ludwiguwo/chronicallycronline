import {createContext, useContext, useSyncExternalStore} from 'react'

function breakpoint(query:string){
  const media=typeof window!=='undefined'?window.matchMedia?.(query):null
  const get=()=>!!media?.matches
  const subscribe=(changed:()=>void)=>{
    media?.addEventListener('change',changed)
    return ()=>media?.removeEventListener('change',changed)
  }
  return ()=>useSyncExternalStore(subscribe,get,()=>false)
}

export const useCompactNavigation=breakpoint('(max-width: 1279px)')
export const useSingleColumn=breakpoint('(max-width: 1023px)')
export type BuilderView='Gear'|'Edit'|'Stats'
export const BuilderViewport=createContext<{view?:BuilderView;edit?:()=>void;fromSlot?:boolean}>({})
export const useBuilderViewport=()=>useContext(BuilderViewport)
