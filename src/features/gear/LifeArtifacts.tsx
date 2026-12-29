import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Copy } from 'lucide-react'
import { Button, Select, Switch } from '@/components/ui'
import { combinations } from './combinations'
import { findSet, stoneEffects, stones } from './lightstones'
import {
  activeLifeStones,
  allowedArtifacts,
  categoryEffects,
  copyLifePair,
  emptyLifeGear,
  emptyLifePair,
  lifePairEffects,
  lifeStone,
  type LifePair,
  type Skill,
} from './lifeGear'
import { describe } from './stats'
import { Hint, Source, StatRows, TitleRow, usePlanner } from './shared'
import { ArtifactSockets } from './ArtifactEditor'
export { LifeStonePreview } from './ArtifactEditor'
import { activeBuilderStones, hasBuilderPair, lifeSkill, lifeStones, setLifeSockets } from './lifeBuilderModel'
const familyStones = stones.filter((s) => lifeStone(s.id))
const recipes = combinations.filter((c) => c.life && c.ids.every(lifeStone))

// Every life skill remembers its own artifact pair and four sockets.
export function LifeArtifactSlots({side,socket,children}:{side:0|1;socket?:number;children:ReactNode}){
  const {b,change}=usePlanner()
  const skill=lifeSkill(b)
  const g=b.lifeGear??emptyLifeGear
  return <ArtifactSockets side={side} socket={socket}
    ids={lifeStones(g,skill)} active={activeBuilderStones(g,skill)}
    save={(values,message)=>change({lifeGear:setLifeSockets(g,skill,values)},message)}>
    {children}
  </ArtifactSockets>
}

export function LifeArtifacts({ skill }: { skill: Skill }) {
  const { b, change } = usePlanner()
  const g = b.lifeGear ?? emptyLifeGear
  const inBuilder = b.kind==='life' && hasBuilderPair(g,skill==='Barter'?'Bartering':skill)
  const pair = g.pairs?.[skill] ?? emptyLifePair
  const allowed = allowedArtifacts(skill)
  const copy = copyLifePair(b, skill)
  const active = activeLifeStones(pair)
  const dormant = pair.stones.filter((n, i) => n && !active[i]).length
  const set = findSet(active)
  const stoneOptions = [
    { value: '0', label: 'Empty socket' },
    ...familyStones.map((stone) => ({
      value: String(stone.id),
      label: stone.short + ' · ' + (describe(categoryEffects(skill, stone.stats)) || 'Set ingredient'),
    })),
  ]
  const available = recipes.filter((r) => Object.keys(categoryEffects(skill, r.stats)).length > 0)
  const pick = (edit: Partial<LifePair>) =>
    change({ lifeGear: { ...g, pairs: { ...g.pairs, [skill]: { ...pair, ...edit } } } })
  const enable = (separate: boolean) => {
    const hasShared = copy.artifacts.some(Boolean)
    const pairs = !g.pairs && separate && hasShared ? { [skill]: copy } : g.pairs
    change(
      { lifeGear: { ...g, separate, pairs } },
      separate ? 'Life artifacts separated by skill' : 'Shared artifacts restored',
    )
  }
  return (
    <section className="panel gear-block">
      <TitleRow right={<Source id={10550}>Category rules</Source>}>{skill} artifacts</TitleRow>
      {inBuilder&&<Hint>
        The <Link className="gear-source" to="/character/default">{skill} artifacts in Gear Builder</Link> take precedence.
        This saved pair stays inactive until both builder slots are empty.
      </Hint>}
      <Switch label="Equip separate artifacts for each life skill" checked={!!g.separate} onChange={enable} />
      <small className="muted">
        This replaces the shared pair’s life artifacts and Flora effects for all skills. Combat artifacts stay active.
        Turn it off to restore the shared setup. Your saved pairs are kept.
      </small>
      {g.separate ? (
        <>
          <div className="gear-fields">
            {pair.artifacts.map((value, i) => (
              <div className="gear-tight" key={i}>
                <Select
                  label={'Artifact ' + (i + 1)}
                  value={value}
                  options={[
                    { value: '', label: 'Unequipped' },
                    ...allowed.map((a) => ({
                      value: a.key,
                      label: 'Sethra · ' + describe(a.stats),
                    })),
                  ]}
                  onChange={(key) => {
                    const artifacts: LifePair['artifacts'] = [...pair.artifacts]
                    artifacts[i] = key
                    pick({ artifacts })
                  }}
                />
                {[i * 2, i * 2 + 1].map((n) => (
                  <Select
                    key={n}
                    aria-label={skill + ' lightstone ' + (n + 1)}
                    value={String(pair.stones[n])}
                    options={stoneOptions}
                    onChange={(v) => pick({ stones: pair.stones.toSpliced(n, 1, Number(v)) })}
                  />
                ))}
              </div>
            ))}
          </div>
          <Select
            label={'Apply a ' + skill + ' combination'}
            value=""
            placeholder="Choose a recipe"
            options={available.map((r) => ({
              value: r.name,
              label: r.name + ' · ' + describe(categoryEffects(skill, stoneEffects(r.ids))),
            }))}
            onChange={(name) => {
              const recipe = available.find((r) => r.name === name)
              if (recipe) pick({ stones: [...recipe.ids, 0].slice(0, 4) })
            }}
          />
          <div className="gear-zone-brief">
            <h3>{set?.name ?? 'No active set'}{inBuilder&&' · Inactive'}</h3>
            {set && !available.includes(set) && (
              <small className="muted">This set has no matching bonus for {skill}.</small>
            )}
            <StatRows stats={lifePairEffects(skill, pair)} empty="No applicable effects for this skill" />
            {dormant > 0 && <small className="muted">{dormant} inactive lightstones need an artifact.</small>}
          </div>
          <small className="muted">
            Only matching effects count. Common Life EXP and mastery apply to {skill} alone. Recipes replace all four
            sockets. Copies are plans and do not check inventory.
          </small>
          <div className="row">
            <Button
              size="sm"
              disabled={!copy.artifacts.some(Boolean) && !copy.stones.some(Boolean)}
              onClick={() => pick(copy)}
            >
              <Copy size={14} />
              Copy compatible items
            </Button>
            <Button
              size="sm"
              disabled={!pair.artifacts.some(Boolean) && !pair.stones.some(Boolean)}
              onClick={() => pick(emptyLifePair)}
            >
              Clear {skill} pair
            </Button>
          </div>
        </>
      ) : (
        <Hint>
          The shared pair can affect every skill. On first use, matching shared artifacts are copied into {skill}. Other
          skills start empty.
        </Hint>
      )}
      <div className="row">
        <Button size="sm" asChild>
          <Link to="/artifacts/lifeskill/lightstone/sets">
            Shared artifact catalog <ArrowRight size={14} />
          </Link>
        </Button>
        <Source id={246}>Combination effects</Source>
      </div>
    </section>
  )
}
