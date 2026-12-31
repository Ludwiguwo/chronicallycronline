import { useLab } from '@/features/enhance/lab/useLab'
import { upgradeResources, upgradeForecast, type UpgradeForecast } from './upgradeForecast'
import { EnhancementOverview, UpgradeStats, usePathCosts, type ShowEstimate } from './PathCosts'
import { Fragment, useMemo, useState, type ReactNode } from 'react'
import { Collapsible } from 'radix-ui'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { Check, ChevronRight, CopyPlus, SlidersHorizontal, TriangleAlert, ArrowRight } from 'lucide-react'
import { Button, Empty, ItemIcon, Select, Switch, Tabs } from '@/components/ui'
import { apBrackets, nextBracket } from '@/features/enhance/brackets'
import { silver } from '@/lib/format'
import { defenseMilestones } from './enhancing'
import { maxBuilds, uniqueId, type Build } from './build'
import { zones } from './combat'
import {
  equipmentName,
  gearGrade,
  enhanceMark,
  pieceByKey,
  pieceIcon,
  pieceLabel,
  slotNames,
  pieceGrade,
  type Piece,
} from './equipment'
import { possibleEnhancements } from './optimizer'
import { lookupPiece } from './pricing'
import { usePrices, type Prices } from './usePrices'
import { AttemptBreakdown, PriceButton } from './MaterialPrices'
import { upgradeMaterials } from './materialCosts'
import {
  ChangeNumber,
  Hint,
  Meter,
  Numeric,
  PriceNote,
  ScoreStrip,
  Source,
  TitleRow,
  Tip,
  options,
  route,
  usePlanner,
} from './shared'
import { ArtTile } from './GearWheel'
import { compactSilver } from './railSilver'
import { planProgression, progressionTargets, progressionProgress, projectedAttack, progressionMarkers } from './progression'
import { progressionRequests,priceRoute,priceSteps,type PriceMethod,type StepPrice } from './progressionCosts'
import { AnalysisLoadout } from './ComparisonWorkspace'
import { ComparisonBrackets } from './ComparisonBrackets'
import { useSingleColumn } from './plannerViewport'
import {
  attackFor,
  exactAttack,
  firstGoal,
  meetsGoal,
  milestones,
  planUpgrade,
  routePriceRequests,

  unrecordedRewards,
  upgradeGap,
  type UpgradeGoal,
  type UpgradeStep,
  type WeaponMode,
} from './comparisonUpgrade'

function NextUpgrades({ next, prices, engine, show }: { next: ReturnType<typeof possibleEnhancements>; prices: Prices; engine: UpgradeForecast; show:ShowEstimate }) {
  const { b, summary: s, change } = usePlanner()
  return (
    <section className="panel ga-panel">
      <TitleRow>Next level by slot</TitleRow>
      {next.length ? (
        <>
          <div className="table-scroll">
            <table className="ga-route-table">
              <thead>
                <tr>
                  <th>Next upgrade</th>
                  <th>Active AP</th>
                  <th>DP</th>
                  <th>Monster AP</th>
                  <th>Enhance</th>
                  <th>Item price</th>
                  <th aria-label="Actions" />
                </tr>
              </thead>
              <tbody>
                {next.map((row) => {
                  const { price } = lookupPiece(row.to, b.cls, prices.book)
                  const icon = pieceIcon(row.to, b.cls)
                  const range = engine.forStep(row)
                  return (
                    <tr key={row.slot}>
                      <td>
                        <div className="ga-upgrade-item">
                          {icon && <ItemIcon id={icon} name={row.name} size={34} />}
                          <span>
                            <b>{slotNames[row.slot]}</b>
                            <small>{row.name}</small>
                            {range && <UpgradeStats slot={row.slot} range={range} show={show}/>}
                          </span>
                        </div>
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.sheet - s.sheet} />
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.dp - s.dp} />
                      </td>
                      <td>
                        <ChangeNumber value={row.summary.pve - s.pve} />
                      </td>
                      <td title={range && !range.cost.missing.length ? silver(range.cost.total)+' silver' : 'No complete quote'}>
                        {range && !range.cost.missing.length ? money(range.cost.total) : '—'}
                      </td>
                      <td>{price !== undefined ? silver(price, true) : '—'}</td>
                      <td>
                        <Button size="sm" onClick={() => change(row.build, 'Enhancement applied')}>
                          Apply
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <small className="muted">
            Enhance uses your level and material settings. Item prices are outright purchases. Manual prices and Caphras reset when enhancement changes.
          </small>
        </>
      ) : (
        <Empty
          title="No listed upgrades"
          description="Equip a piece below its highest listed stage or start with the suggested gear above."
        />
      )}
    </section>
  )
}

const level = (p: Piece) => p.listing ? enhanceMark(p) : (pieceGrade(p) || 'Base')
const money=(n?:number)=>n===undefined?'—':n===0?'Free':compactSilver(n)
function RouteIcon({piece,cls}:{piece:Piece;cls:string}){
  return <ArtTile id={pieceIcon(piece,cls)} name={pieceLabel(piece,cls)} piece={piece} grade={gearGrade(pieceByKey.get(piece.key),cls)}/>
}
function CostCell({quote}:{quote:StepPrice}){
  const detail=<div className="ga-route-price">
    <b>{quote.source}</b>
    {!!quote.ingredients?.length&&<div className="row">{quote.ingredients.map(id=><ItemIcon key={id} id={id} size={26}/>)}</div>}
    <span>{quote.cost===undefined?'No complete quote':silver(quote.cost)+' silver'}</span>
    {!!quote.sharedStack&&<span>The next grade pays the shared stack.</span>}
    {quote.alternative!==undefined&&<span>Enhance for {money(quote.alternative)} on average</span>}
    {!!quote.missing?.length&&<span>Unpriced · {quote.missing.join(', ')}</span>}
    {!!quote.excluded?.length&&<span>Excluded · {quote.excluded.join(', ')}</span>}
  </div>
  return <Tip text={detail}>
    {quote.url?<Link to={quote.url} aria-label={quote.source+' · '+money(quote.cost)}>{money(quote.cost)}</Link>:
       <span tabIndex={0}>{money(quote.cost)}</span>}
  </Tip>
}
function RouteTable({steps,quotes,mode,guided,show}:{steps:UpgradeStep[];quotes:StepPrice[];mode:WeaponMode;guided:boolean;show:ShowEstimate}){
  const {b,summary,change}=usePlanner()
  const markers=progressionMarkers(summary,steps,mode)
  return (
    <div className="ga-steps table-scroll">
      <table className="ga-route-table ga-upgrades" aria-label="Enhancement route">
        <thead><tr>
          <th>#</th><th>Item</th><th>Level</th><th>AP</th><th>DP</th><th>After</th><th>Silver</th><th>Per point</th><th aria-label="Apply"/>
        </tr></thead>
        <tbody>
        {steps.map((row,i)=>{
          const {from,to,delta,slot}=row
          const item=pieceByKey.get(to.key)!
          const name=equipmentName(item,b.cls)
          const quote=quotes[i]
          const converted=from&&row.kind==='replacement'
          const old=from&&pieceByKey.get(from.key)
          const edana=converted&&old?.family==='Slumbering Origin'&&item.family==='Edana'
          const transform=converted&&(edana||quote.variant==='reform'||(old?.family==='Kharazad'&&item.family==='Ekleta')||
              (old?.family===item.family&&['Alchemy','Sovereign'].includes(item.family)))
          const bought=quote.variant==='resale'||quote.variant==='market'&&!!quote.range
          const display=from&&row.kind==='enhancement'?from:to
          const grade=from?level(from)+' → '+(edana?'Base → ':'')+level(to):slot==='alchemy'?'–':level(to)
          const attack=guided?projectedAttack(summary,row.summary,mode):mode==='Both'?exactAttack(row.summary,'Succession')+'/'+exactAttack(row.summary,'Awakening'):exactAttack(row.summary,mode)
          const gain=mode==='Both'?Math.max(delta.ap,delta.aap):mode==='Succession'?delta.ap:delta.aap
          const subtitle=transform&&quote.variant==='reform'&&quote.ingredients?.length===1?'Convert with '+quote.source:
            bought?(money(quote.cost)+(quote.alternative!==undefined?' · Enhance '+money(quote.alternative):'')):
            (converted||row.kind==='starter')&&from?pieceLabel(from,b.cls):slot==='alchemy'&&!from?'Empty Slot':''
          const tag=row.kind==='starter'?'Hyperboost':transform?'TRF':bought?(quote.variant==='resale'?'Buy & sell yours':'Buy'):quote.variant==='exchange'?quote.source:row.kind==='replacement'?'Buy':''
          const help=slotNames[slot]+' · '+(from?pieceLabel(from,b.cls)+' → ':'')+pieceLabel(to,b.cls)
          return <Fragment key={slot+'-'+i}>
            <tr data-kind={row.kind} data-free={quote.cost===0} data-reform={!!transform}>
              <td>{i+1}</td>
              <td>
                <div className="ga-upgrade-item" title={help}>
                  {transform&&<><RouteIcon piece={from} cls={b.cls}/><ArrowRight size={12}/></>}
                  <RouteIcon piece={display} cls={b.cls}/>
                  <div className="ga-upgrade-description">
                    <b data-rarity={gearGrade(item,b.cls)}>{name}</b>
                    {(tag||subtitle)&&<small>{tag&&<em>{tag}</em>}{subtitle}</small>}
                    {quote.range&&<UpgradeStats slot={slot} range={quote.range} show={show} alternative={!quote.usesRange}/>}
                    {quote.secondary&&<UpgradeStats slot={slot} range={quote.secondary} show={show}/>}
                    <small className="ga-phone-delta">{grade} {gain>0&&' +'+gain+' AP'} {delta.dp>0&&' +'+delta.dp+' DP'}</small>
                  </div>
                </div>
              </td>
              <td title={quote.range?'Base chance '+quote.range.selected.at(-1)!.rule.rate+'%':row.stage?'Base chance '+Number(row.stage.step.base.toFixed(5))+'%':help}>{grade}</td>
              <td title={mode==='Both'?'AP +'+delta.ap+' · AAP +'+delta.aap:undefined}>{gain?<ChangeNumber value={gain}/>: '–'}</td>
              <td>{delta.dp?<ChangeNumber value={delta.dp}/>: '–'}</td>
              <td>{attack} · {row.summary.dp}</td>
              <td><CostCell quote={quote}/></td>
              <td>{money(quote.perPoint)}</td>
              <td>
                <Button size="icon" variant="ghost" aria-label={i?'Apply through '+(i+1):'Apply step'}
                   title={'Apply through step '+(i+1)} onClick={()=>change(row.build,'Applied through step '+(i+1))}>
                  <Check size={15}/>
                </Button>
              </td>
            </tr>
            {markers[i].map(g=><tr key={g.name} className="ga-path-goal"><td colSpan={9}>
              <span><Check size={13}/>{g.name} reached</span> {attack} AP · {row.summary.dp} DP
            </td></tr>)}
          </Fragment>
        })}
        </tbody>
      </table>
    </div>
  )
}

type WeaponSelection = {mode:WeaponMode;changeMode:(v:WeaponMode)=>void}

function UpgradeLayout({mode,changeMode,settings,children}:WeaponSelection & {settings?:ReactNode;children:ReactNode}){
  const compact=useSingleColumn()
  const loadout=<aside className="ga-stack ga-progress-side" aria-label="Upgrade build">
    <AnalysisLoadout compact equipmentOnly heading={
      <Tabs value={mode} aria-label="Upgrade weapons" onChange={v=>changeMode(v as WeaponMode)}
        options={options(['Both','Awakening','Succession'])}/>
    }/>
  </aside>
  return <div className="ga-analysis">
    <div className="ga-planner ga-progress">
      {!compact&&loadout}
      <div className="ga-stack ga-path-results">
        <Collapsible.Root>
          <header className="ga-page-heading">
            <h2>Upgrade Path</h2>
            {(compact||settings)&&<Collapsible.Trigger asChild>
              <Button size="icon" variant="ghost" aria-label="Upgrade options" title="Upgrade options">
                <SlidersHorizontal size={17}/>
              </Button>
            </Collapsible.Trigger>}
          </header>
          <Collapsible.Content className="ga-upgrade-controls" forceMount>
            {compact&&loadout}
            {settings&&<div className="ga-settings panel">{settings}</div>}
          </Collapsible.Content>
        </Collapsible.Root>
        {children}
      </div>
    </div>
  </div>
}

function UnavailablePath({mode,changeMode}:WeaponSelection){
  const life=usePlanner().b.kind==='life'
  const hint=life?'No curated loadout for this bracket yet.':'Loadout data unavailable'
  return <UpgradeLayout mode={mode} changeMode={changeMode}>
        <div className="ga-milestones" role="group" aria-label="Upgrade goals">
          {milestones.map(({name})=><Button key={name} disabled size="sm" variant="ghost" title={hint}>
            <span>{name}</span><Meter value={0} label={name+' progress'}/>
            <small>{hint}</small>
          </Button>)}
        </div>
        <Empty title="No upgradeable endgame pieces equipped." description={life?"Choose a combat build to plan AP and DP upgrades.":"Choose Succession to plan upgrades for Shai."}/>
  </UpgradeLayout>
}

function UpgradePath(){
  const {b}=usePlanner()
  const [selectedMode,setMode]=useState<WeaponMode>()
  const mode=selectedMode??b.spec
  if(b.kind==='life'||(b.cls==='Shai'&&mode!=='Succession'))return <UnavailablePath mode={mode} changeMode={setMode}/>
  return <CombatProgression mode={mode} setMode={setMode}/>
}
function customTarget(query:URLSearchParams):UpgradeGoal|undefined {
  const ap=query.get('ap'),dp=query.get('dp')
  if(ap&&dp&&/^\d{1,4}$/.test(ap)&&/^\d{1,4}$/.test(dp)&&Number(ap)<=1000&&Number(dp)<=1000)
    return {ap:Number(ap),dp:Number(dp)}
}
function CombatProgression({mode,setMode}:{mode:WeaponMode;setMode:(value:WeaponMode)=>void}){
  const {b,summary:s,library,insert}=usePlanner()
  const [query,setQuery]=useSearchParams()
  const custom=customTarget(query)
  const [zone,setZone]=useState('')
  const [fill,setFill]=useState(true)
  const [replace,setReplace]=useState(false)
  const [complete,setComplete]=useState(false)
  const [method,setMethod]=useState<PriceMethod>('expected')
  const [protect,setProtect]=useState(false)
  const [returns,setReturns]=useState('0.845')
  const selected=milestones.find(g=>g.name.toLowerCase()===query.get('bracket')?.toLowerCase())??firstGoal(s,mode)
  const goal=custom??selected
  const {ap,dp}=goal
  const gap=upgradeGap(s,goal,mode)
  const guided=!custom
  const draft=useMemo(()=>guided?
    planProgression(b,mode,milestones.indexOf(selected),fill,complete):
    planUpgrade(b,{ap,dp,mode,fill,replace}),[b,mode,guided,ap,dp,fill,complete,replace,selected])
  const progress=useMemo(()=>progressionProgress(b,mode),[b,mode])
  const next=useMemo(()=>possibleEnhancements(b),[b])
  const request=useMemo(()=>routePriceRequests(b,draft.steps,next,method==='expected'?progressionRequests(draft.steps):undefined),[b,draft.steps,next,method])
  const prices=usePrices(request)
  const resources = useMemo(
    () =>
      upgradeResources(b.cls, [
        ...Object.values(b.gear),
        ...next.map((r) => r.to),
        ...draft.steps.map((r) => r.to),
        ...(guided ? progressionTargets(mode).flatMap((group) => [...group.values()]) : []),
      ]),
    [b, mode, draft.steps, next, guided],
  )
  const lab = useLab(resources.keys, resources.variants)
  const engine = useMemo(() => upgradeForecast(b.cls, lab.ctx), [b.cls, lab.ctx])
  const { prices: basic, variants, variantSids, manual } = prices.book
  const loading = prices.loading || (method !== 'purchase' && lab.loading)
  const price = useMemo(
    () =>
      priceRoute(
        mode,
        { prices: basic, variants, variantSids, manual, region: prices.region },
        method,
        protect,
        Number(returns),
        engine,
      ),
    [mode, basic, variants, variantSids, manual, prices.region, method, protect, returns, engine],
  )
  const plan = useMemo(
    () =>
      guided && method === 'expected' && !loading
        ? planProgression(b, mode, milestones.indexOf(selected), fill, complete, (row) => price(row).cost)
        : draft,
    [draft, guided, method, loading, b, mode, selected, fill, complete, price],
  )
  const { steps } = plan
  const quotes = useMemo(() => priceSteps(steps, price, method), [steps, price, method])
  const costs = usePathCosts(b, steps, quotes)
  const simulatorOnly = useMemo(
    () =>
      upgradeMaterials(b).filter(
        (stage) => method === 'attempt' || !next.some((row) => row.slot === stage.slot && engine.forStep(row)),
      ),
    [b, method, next, engine],
  )
  const missing=quotes.filter(q=>q.cost===undefined).length
  const total=quotes.reduce((sum,q)=>sum+(q.cost??0),0)
  const excluded=[...new Set(quotes.flatMap(q=>q.excluded??[]))]
  const currentAP=attackFor(s,mode)
  const apLabel=mode==='Both'?'AP & AAP':mode==='Awakening'?'AAP':'AP'
  function target(goal:UpgradeGoal,name=''){
    const next=new URLSearchParams(query)
    next.delete('bracket')
    next.set('ap',String(goal.ap))
    next.set('dp',String(goal.dp))
    setQuery(next,{replace:true,preventScrollReset:true})
    setZone(name)
  }
  function selectBracket(g:typeof selected){
    const next=new URLSearchParams(query)
    next.delete('ap')
    next.delete('dp')
    next.set('bracket',g.name.toLowerCase())
    setQuery(next,{replace:true,preventScrollReset:true})
    setZone('')
    setComplete(false)
  }
  function copy(build:Build){
    insert({...build,name:b.name.slice(0,51)+' · upgraded',id:uniqueId()})
  }
  const hasStarter=steps.some(o=>o.kind==='starter')
  const replacements=steps.some(o=>o.kind!=='enhancement'&&o.from)
  const rewards=unrecordedRewards(b)
  const checkLogs=(plan.gap.ap>0&&rewards.ap>0)||(plan.gap.dp>0&&rewards.dp>0)
  const low=!meetsGoal(s,milestones[0],mode)
  return (
    <UpgradeLayout mode={mode} changeMode={setMode} settings={<>
          <section className="ga-stack">
            <TitleRow>Target stats</TitleRow>
            <Select
              label="Use a monster zone"
              value={zone}
              onChange={(v) => {
                const z = zones.find((z) => z.name === v)
                target(z ? { ap: z.ap, dp: z.dp ?? s.dp } : goal, v)
              }}
              options={[
                { value: '', label: 'Custom target' },
                ...zones.filter((z) => z.dp !== undefined).map((z) => ({ value: z.name, label: z.name })),
              ]}
            />
            <div className="gear-fields">
              <Numeric label={'Target ' + apLabel} max={1000} value={ap} onChange={(n) => target({ ap: n, dp })} />
              <Numeric label="Target DP" max={1000} value={dp} onChange={(n) => target({ ap, dp: n })} />
            </div>
            <small className="muted">
              {gap.ap} {apLabel} and {gap.dp} DP needed
            </small>
            <div className="gear-between">
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  target({
                    ap: nextBracket(apBrackets, currentAP)?.[0] ?? currentAP,
                    dp: nextBracket(defenseMilestones, s.dp)?.[0] ?? s.dp,
                  })
                }
              >
                Use next brackets
              </Button>
              <Button size="sm" asChild>
                <Link to={route('brackets')}>
                  Brackets <ChevronRight size={14} />
                </Link>
              </Button>
            </div>
            <Switch checked={fill} onChange={setFill} label="Fill empty slots with starter gear" />
            {!guided&&<Switch checked={replace} onChange={setReplace} label="Allow equipment replacements" />}
            {mode === 'Both' && (
              <small className="muted">Both weapons must reach the AP goal. Progress uses the lower AP value.</small>
            )}
          </section>
             <section className="ga-stack">
              <TitleRow>Enhancement route</TitleRow>
              <Tabs aria-label="Route prices" value={method} onChange={v=>setMethod(v as PriceMethod)} options={[
                {value:'expected',label:'Average cost'},{value:'attempt',label:'One attempt'},{value:'purchase',label:'Purchase price'}]}/>
              {method==='attempt'&&<Switch label="Protected attempts" checked={protect} onChange={setProtect}/>}
              {method==='expected'&&<Select label="Resale proceeds" value={returns} onChange={setReturns} options={[
                {value:'0.845',label:'Value Pack · 84.5%'},{value:'0.65',label:'Standard · 65%'},{value:'0',label:'Keep old equipment'}]}/>}
              <Switch checked={guided} onChange={on=>on?selectBracket(selected):target(goal)} label="Follow the selected bracket build"/>
              {guided&&<Switch checked={complete} onChange={setComplete} label="Continue to the full AP and DP target"/>}
              <small className="muted">{guided?'The bracket route compares your equipment with each recommended stage. Switch to a custom target to restrict family replacements.':'Custom targets use the fewest upgrades that close the gap for each weapon.'}</small>
              <div className="gear-between"><PriceButton/><Source id={262}>Gear progression</Source></div>
              <AttemptBreakdown stages={simulatorOnly} prices={prices}/>
             </section>
    </>}>
          <div className="ga-milestones" role="group" aria-label="Upgrade goals">
            {milestones.map((g,i)=>{
              const done=meetsGoal(s,g,mode)
              const {met,total,percent}=progress[i]
              return <Button key={g.name} size="sm" variant="ghost" aria-pressed={guided&&g===selected}
                data-reached={done} onClick={()=>selectBracket(g)} title={met+' of '+total+' equipment slots at this stage · '+percent+'%'}>
                <span>{g.name}{done&&<Check size={12}/>}</span>
                <Meter label={g.name+' progress'} value={percent}/>
                <small><span>{g.ap} AP</span><span>{g.dp} DP</span></small>
              </Button>
            })}
          </div>
          <EnhancementOverview state={costs} lab={lab} quotes={quotes} method={method} total={total} missing={missing} loading={loading}/>
          {guided&&low?<div className="ga-route-warning"><TriangleAlert size={14}/>
            <span>Below the first goal. Steps use your gear, then follow the bracket build.
              {hasStarter&&method==='expected'&&' Hyperboost assumes eligible rewards.'}
            </span>
          </div>:!guided?<div className="gear-between">
            <h3>{zone||'Custom target'} · {ap} {apLabel} · {dp} DP</h3>
            <Button size="sm" onClick={()=>selectBracket(selected)}>Back to brackets</Button>
          </div>:null}
          {steps.length>0&&<>
            <RouteTable key={b.id+mode+(guided?selected.name:'custom')} steps={steps} quotes={quotes} mode={mode} guided={guided} show={costs.showEstimate}/>
            <section className="ga-route-total panel">
              <div><small>Steps</small><b>{steps.length}</b></div>
              <div><small>{method!=='expected'?'Quoted steps':missing?'Known silver needed':'Net silver needed'}</small>
                <b title={loading||missing===quotes.length?undefined:silver(total)+' silver'}>{loading?'…':missing===quotes.length?'—':compactSilver(total)}</b></div>
              <Button size="sm" disabled={library.builds.length>=maxBuilds} onClick={()=>copy(plan.build)}><CopyPlus size={14}/>Save projected build</Button>
            </section>
          </>}
          {plan.reached?<div className="row gear-positive"><Check size={15}/>{steps.length?'Target reached by this route.':'You already meet this target.'}</div>:
            <Hint>
              The listed stages leave {plan.gap.ap} {apLabel} and {plan.gap.dp} DP to reach the goal.{' '}
              {!fill&&!Object.keys(b.gear).length?<Button size="sm" variant="ghost" onClick={()=>setFill(true)}>Preview starter gear</Button>:
                guided&&!complete?<Button size="sm" onClick={()=>setComplete(true)}>Continue to target</Button>:
                !guided&&!replace?<Button size="sm" variant="ghost" onClick={()=>setReplace(true)}>Include equipment changes</Button>:
                <>Review your <Link className="gear-source" to="/character/default">equipment</Link>.</>}
              {checkLogs&&<span> Unchecked <Link className="gear-source" to={route('journals')}>family rewards</Link> list up to {rewards.ap} AP and {rewards.dp} DP. Verify completion before counting them.</span>}
            </Hint>}
          {steps.length>0&&<>
            <div className="panel ga-panel">
              <TitleRow>Projected build · {steps.length} steps</TitleRow>
              <ScoreStrip compact s={plan.summary}/>
              <PriceNote prices={prices}/>
              <small className="muted">
                {method==='expected'?'Estimates include average stack, protection and repair costs. Resale credits '+(Number(returns)*100).toFixed(1)+'% of the old item price.':
                  method==='attempt'?'One roll per supported grade uses the protection switch. Other rows use a purchase quote. Open a level to compare its average cost.':'Each quote buys that item outright. Rows are alternatives to enhancing.'}
                {!!excluded.length&&' Excludes unpriced bound materials · '+excluded.join(', ')+'.'}
                {!!missing&&!loading&&' '+missing+' unpriced steps are omitted from the total.'}
                {hasStarter&&method==='expected'&&' Free starter items assume you can claim the Hyperboost rewards.'}
              </small>
              <small className="muted">Applying a step also applies all earlier changes. Upgrading clears the old manual price and Caphras level. {replacements&&'Replacements may change set bonuses and sockets. Save a separate build to keep your current equipment.'}</small>
            </div>
          </>}
          <NextUpgrades next={next} prices={prices} engine={engine} show={costs.showEstimate}/>
    </UpgradeLayout>
  )
}

export default function UpgradePage(){
 const {pathname}=useLocation()
 return pathname.replace(/\/+$/,'').endsWith('/brackets')?<ComparisonBrackets/>:<UpgradePath/>
}
