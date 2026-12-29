import {Link} from 'react-router-dom'
import {Pencil, StickyNote} from 'lucide-react'
import {Button} from '@/components/ui'
import {classEmblemUrl} from './itemArtwork'
import {Tip,route,usePlanner} from './shared'

export function BuildHeader(){
  const {b,open}=usePlanner()
  return <header className="gp-build-head">
    <Tip text={b.cls+' · Level '+b.level+' · '+b.spec}>
      <Link aria-label={'Character info · '+b.cls} to={route('character-info')}>
        <img src={classEmblemUrl(b.cls)} alt=""/>
      </Link>
    </Tip>
    <Button className="gp-build-title" variant="ghost" onClick={()=>open('rename')} aria-label={'Rename '+b.name}>
      <span>{b.name}</span><Pencil size={13}/>
    </Button>
    <Tip text={b.notes||'Build Note'}>
      <Button className="gp-note" variant="ghost" aria-label="Build Note" data-filled={!!b.notes} onClick={()=>open('rename')}>
        <StickyNote size={17}/>
      </Button>
    </Tip>
  </header>
}
