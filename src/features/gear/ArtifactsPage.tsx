import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Archive, ChevronLeft, ChevronRight, Star, Trash2 } from 'lucide-react'
import clsx from 'clsx'
import { Button, Empty, Modal, Select, Switch, Tabs } from '@/components/ui'
import { silver } from '@/lib/format'
import { add, describe, matches, type Stat, type Stats } from './stats'
import { combinations } from './combinations'
import { artifactByKey, artifacts, disruptId, stoneById, stoneEffects, stoneTier, stones, type Lightstone } from './lightstones'
import { builderRecipes, builderSockets, builderStoneEffects, findBuilderSet } from './builderLightstones'
import { socketedStones, withArtifact } from './build'
import { bill, priceRequests, subtotal } from './pricing'
import { usePrices } from './usePrices'
import { Hint, PriceNote, SearchBox, Source, StatRows, Tip, TitleRow, route, usePlanner } from './shared'

import { ArtifactIcon, FavoriteSet, StoneIcon, setStones, useFavoriteSets } from './ArtifactEditor'
export { ArtifactPanel } from './ArtifactEditor'

type Pick = { kind: 'artifact' | 'stone'; index: number }
// Keep the guide's family order in the standalone catalog. Disrupt sits
// between Veil and Mountain and has no corresponding market listing.
const catalogOrder = (stone: Lightstone) => stone.id === disruptId ? 760005 : stone.base
function stoneDescription(stone: Lightstone) {
  if (stone.id === disruptId) return 'Special Attack Evasion Rate +1%'
  return describe(stone.stats) || 'Combination catalyst'
}
function Picker({ picker, close }: { picker: Pick; close: () => void }) {
  const { b, change } = usePlanner()
  const [search, query] = useState('')
  const isStone = picker.kind === 'stone'
  const [family, setFamily] = useState('')
  const index = picker.index
  const values = isStone
    ? builderSockets.filter((s) => (!family || family === s.family) && matches(search, s.name, stoneDescription(s)))
    : artifacts.filter(
        (a) => (!family || (family === 'Life') === !!a.life) && matches(search, a.name, describe(a.stats)),
      )
  const choose = (v: number | string) => {
    if (typeof v === 'number') change({ stones: b.stones.toSpliced(index, 1, v) })
    else change(withArtifact(b, index, v))
    close()
  }
  return (
    <Modal
      open
      onOpenChange={(v) => !v && close()}
      className="gear-modal-wide"
      title={isStone ? 'Select lightstone' : 'Select artifact'}
      description={
        isStone
          ? 'Each occupied artifact can hold two lightstones.'
          : 'Swapping the artifact preserves its lightstone plan.'
      }
    >
      <div className="stack">
        <div className="gear-filters">
          <SearchBox placeholder="Find by name or bonus" value={search} onChange={query} />
          <Select
            aria-label="Type"
            value={family}
            onChange={setFamily}
            options={[
              { value: '', label: 'All types' },
              ...(isStone ? ['Fire', 'Earth', 'Wind', 'Flora', 'Special'] : ['Combat', 'Life']).map((v) => ({
                value: v,
                label: v,
              })),
            ]}
          />
        </div>
        <div className="gear-modal-list">
          {values.map((entry) => {
            const isArtifact = 'key' in entry
            const selected = isArtifact ? b.artifacts[index] === entry.key : b.stones[index] === entry.id
            return (
              <Button
                key={isArtifact ? entry.key : entry.id}
                className="gear-choice"
                variant="ghost"
                aria-pressed={selected}
                onClick={() => choose(isArtifact ? entry.key : entry.id)}
              >
                {isArtifact ? <ArtifactIcon a={entry} /> : <StoneIcon id={entry.id} />}
                <span className="gear-choice-copy">
                  <strong>{entry.name}</strong>
                  <small>{isArtifact ? describe(entry.stats) : stoneDescription(entry)}</small>
                </span>
                <ChevronRight size={15} />
              </Button>
            )
          })}
          {!values.length && <Empty title="No matching items" />}
        </div>
        <div className="gear-actions">
          <Button variant="ghost" onClick={() => choose(isStone ? 0 : '')}>
            <Trash2 size={15} />
            Clear slot
          </Button>
          <Button onClick={close}>Cancel</Button>
        </div>
      </div>
    </Modal>
  )
}
export default function ArtifactsPage() {
  const { b, change, open, library, summary } = usePlanner()
  const path = useLocation().pathname.toLowerCase()
  const navigate = useNavigate()
  const life = path.includes('/life')
  const mode =
    (/\/artifacts?\/?$/.test(path) && path.split('/').filter(Boolean).length > 1) ||
    /\/(?:combat|lifeskill)\/stats\/?$/.test(path)
      ? 'artifacts'
      : /\/lightstones?(?:\/stats)?\/?$/.test(path)
        ? 'lightstones'
        : 'sets'
  const [picker, setPicker] = useState<Pick>()
  const [search, query] = useState('')
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState('')
  const [amp, setAmp] = useState(false)
  const [sum, setSum] = useState(true)
  const [guide, setGuide] = useState(false)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const { favorites, toggle } = useFavoriteSets()
  const active = socketedStones(b)
  const current = findBuilderSet(active)
  const values = add(summary.sources.Artifacts, summary.sources.Lightstones)
  const dormant = b.stones.filter((n, i) => n && !active[i]).length
  const prices = usePrices(priceRequests([{ ...b, gear: {}, crystals: [], session: { ...b.session, ids: [] } }]))
  const cost = subtotal(bill(b, prices.book).filter((row) => row.part === 'Artifacts'))
  const switchRoute = (lifeMode: boolean, section: string) => {
    setPage(0)
    query('')
    setSort('')
    navigate(
      '/artifacts/' +
        (lifeMode ? 'lifeskill' : 'combat') +
        '/' +
        (section === 'sets' ? 'lightstone/sets' : section === 'artifacts' ? 'artifact' : 'lightstone'),
    )
  }
  const comboRows = (guide ? combinations : builderRecipes)
    .filter((c) => c.life === life && (!favoritesOnly || favorites.has(c.name)))
    .sort((a, b) => Number(favorites.has(b.name)) - Number(favorites.has(a.name)))
    .map((c) => {
      const ids = c.ids.map((id) => stoneTier(id, amp))
      return { ...c, ids, stats: sum ? (guide ? stoneEffects : builderStoneEffects)(ids) : c.stats }
    })
    .filter((c) => matches(search, c.name, describe(c.stats), ...c.ids.map((id) => stoneById[id].name)))
  const health = (s: Stats) => s[sort as Stat] ?? 0
  if (sort) comboRows.sort((x, y) => health(y.stats) - health(x.stats))
  const aRows = artifacts.filter((a) => !!a.life === life && matches(search, a.name, describe(a.stats), a.source))
  const sRows = (guide ? stones : builderSockets).filter(
    (s) =>
      (s.family === 'Special' || (s.family === 'Flora') === life) &&
      (!stoneById[s.base + 200] || s.amplified === amp) &&
      matches(search, s.name, stoneDescription(s)),
  ).sort((a,b) => catalogOrder(a) - catalogOrder(b))
  const count = mode === 'sets' ? comboRows.length : mode === 'artifacts' ? aRows.length : sRows.length
  const maxPage = Math.max(0, Math.ceil(count / 12) - 1)
  const index = Math.min(page, maxPage)
  const chunk = <T,>(a: T[]) => a.slice(index * 12, (index + 1) * 12)
  const putStone = (id: number, i: number) =>
    change({ stones: b.stones.toSpliced(i, 1, id) }, 'Lightstone placed in slot ' + (i + 1))
  const updateQuery = (v: string) => {
    setPage(0)
    query(v)
  }
  return (
    <div className="gear-layout">
      <aside className="stack">
        {(life || b.lifeGear?.separate) && (
          <section className="panel gear-block">
            <Hint>
              {b.lifeGear?.separate
                ? 'Separate life artifacts are active. Life artifacts and Flora in this shared pair are stored but inactive. Copy compatible items in Life gear.'
                : 'For different artifact pairs per skill, enable separate sets in Life gear.'}
            </Hint>
            <Button size="sm" asChild>
              <Link to={route('life-gear')}>Life gear & skill pairs</Link>
            </Button>
          </section>
        )}
        <section className="panel gear-block">
          <TitleRow
            right={
              <Button
                variant="ghost"
                size="sm"
                onClick={() => change({ stones: [0, 0, 0, 0] })}
                disabled={!b.stones.some(Boolean)}
              >
                Clear stones
              </Button>
            }
          >
            Equipped
          </TitleRow>
          {b.artifacts.map((k, i) => {
            const a = artifactByKey.get(k)
            return (
              <div key={i} className="gear-artifact">
                <Button
                  variant="ghost"
                  className="gear-choice"
                  onClick={() => setPicker({ kind: 'artifact', index: i })}
                  aria-label={'Artifact ' + (i + 1) + ' · ' + (a?.name ?? 'Empty')}
                >
                  <ArtifactIcon a={a} />
                  <span className="gear-choice-copy">
                    <strong>{a?.name ?? 'Choose artifact ' + (i + 1)}</strong>
                    <small>{a ? describe(a.stats) : 'Two lightstone sockets'}</small>
                  </span>
                  <ChevronRight size={15} />
                </Button>
                <div className="gear-stone-row">
                  {[i * 2, i * 2 + 1].map((n) => {
                    const stone = stoneById[b.stones[n]]
                    return (
                      <Button
                        key={n}
                        className={clsx('gear-stone-slot', !a && 'gear-inactive')}
                        onClick={() => setPicker({ kind: 'stone', index: n })}
                        aria-label={'Lightstone ' + (n + 1) + ' · ' + (stone?.name ?? 'Empty')}
                      >
                        <StoneIcon id={b.stones[n]} />
                        <span>{stone?.short ?? 'Slot ' + (n + 1)}</span>
                      </Button>
                    )
                  })}
                </div>
              </div>
            )
          })}
          {dormant > 0 && <Hint>{dormant} planned stones are inactive in this setup.</Hint>}
          {library.builds.length > 1 && (
            <Button size="sm" onClick={() => open('apply')}>
              <Archive size={15} />
              Load preset from build
            </Button>
          )}
        </section>
        <section className="panel gear-block">
          <h3 className="gear-highlight">{current?.name ?? 'No active set'}</h3>
          <StatRows stats={values} />
          {active.includes(disruptId) && <small>Special Attack Evasion Rate +{active.filter(id=>id===disruptId).length}%</small>}
          <div className="gear-between">
            <small className="muted">
              Priced items · {cost.count - cost.missing}/{cost.count}
            </small>
            <b>{cost.count > cost.missing ? silver(cost.value, true) + ' silver' : '—'}</b>
          </div>
          <PriceNote prices={prices} />
        </section>
        <div className="row">
          <Source id={250}>Artifact guide</Source>
          <Source id={246}>Combination effects</Source>
        </div>
      </aside>
      <section className="panel gear-block">
        <div className="gear-between">
          <Tabs
            value={mode}
            onChange={(v) => switchRoute(life, v)}
            aria-label="Artifact catalog"
            options={[
              { value: 'sets', label: 'Lightstone sets' },
              { value: 'artifacts', label: 'Artifacts' },
              { value: 'lightstones', label: 'Lightstones' },
            ]}
          />
          <Select
            aria-label="Play style"
            value={life ? 'life' : 'combat'}
            onChange={(v) => switchRoute(v === 'life', mode)}
            options={[
              { value: 'combat', label: 'Combat' },
              { value: 'life', label: 'Life skills' },
            ]}
          />
        </div>
        <div className="gear-filters">
          <SearchBox placeholder="Find a name, effect or stone" value={search} onChange={updateQuery} />
          {mode === 'sets' && (
            <Select
              aria-label="Sort combinations"
              value={sort}
              onChange={(v) => {
                setSort(v)
                setPage(0)
              }}
              options={[
                { value: '', label: guide ? 'Guide order' : 'Set order' },
                ...(life
                  ? [
                      { value: 'lifeExp', label: 'Life EXP' },
                      { value: 'mastery', label: 'Mastery' },
                      { value: 'weight', label: 'Weight' },
                    ]
                  : [
                      { value: 'monster', label: 'Monster AP' },
                      { value: 'ap', label: 'All AP' },
                      { value: 'accuracy', label: 'Accuracy' },
                      { value: 'critDmg', label: 'Critical damage' },
                      { value: 'hp', label: 'Max HP' },
                      { value: 'dr', label: 'Damage reduction' },
                    ]),
              ]}
            />
          )}
        </div>
        <div className="gear-between">
          <div className="row">
            {mode === 'sets' && (
              <Button
                size="sm"
                variant="ghost"
                aria-pressed={favoritesOnly}
                className="gl-star"
                onClick={() => {
                  setFavoritesOnly(!favoritesOnly)
                  setPage(0)
                }}
              >
                <Star size={15} fill={favoritesOnly ? 'currentColor' : 'none'} />
                Favorites
              </Button>
            )}
            {mode === 'sets' && <Switch label="Include stone effects" checked={sum} onChange={setSum} />}
            {mode !== 'artifacts' && !life && <Switch label="Amplified" checked={amp} onChange={setAmp} />}
            {mode !== 'artifacts' && <Switch label="Guide values" checked={guide} onChange={(v)=>{setGuide(v);setPage(0)}} />}
          </div>
          <small className="muted">{count} results</small>
        </div>
        {mode !== 'artifacts' && guide && (
          <Hint>The Adventurer’s Guide has different bonuses for some stones and sets. Applying them uses the gear builder’s values.</Hint>
        )}
        {mode === 'sets' && (
          <div className="gear-recipe-list">
            {chunk(comboRows).map((c) => (
              <div key={c.name} className={clsx('gear-recipe', c.name === current?.name && 'is-equipped')}>
                <div className="gear-recipe-name">
                  <span className="gl-row">
                    <FavoriteSet name={c.name} active={favorites.has(c.name)} toggle={toggle} />
                    <strong>{c.name}</strong>
                  </span>
                  <div className="gear-stone-icons">
                    {c.ids.map((id, i) => (
                      <Tip key={i} text={stoneById[id].name}>
                        <span tabIndex={0}>
                          <StoneIcon id={id} size={31} />
                        </span>
                      </Tip>
                    ))}
                  </div>
                </div>
                <div className="gear-recipe-effects">{describe(c.stats)}</div>
                <Button
                  size="sm"
                  disabled={c.ids.every((id, i) => b.stones[i] === id) && (c.ids.length === 4 || !b.stones[3])}
                  onClick={() => change({ stones: setStones(c, amp) }, c.name + ' loaded')}
                >
                  Apply set
                </Button>
              </div>
            ))}
          </div>
        )}
        {mode === 'artifacts' &&
          chunk(aRows).map((a) => (
            <div key={a.key} className="gear-recipe">
              <div className="gear-item-line">
                <ArtifactIcon a={a} />
                <div>
                  <h4>{a.name}</h4>
                  <small className="muted">{a.source}</small>
                </div>
              </div>
              <div className="gear-recipe-effects">{describe(a.stats)}</div>
              <div className="row">
                {[0, 1].map((i) => (
                  <Button
                    size="sm"
                    key={i}
                    onClick={() => change(withArtifact(b, i, a.key))}
                    disabled={b.artifacts[i] === a.key}
                  >
                    Slot {i + 1}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        {mode === 'lightstones' &&
          chunk(sRows).map((s) => (
            <div key={s.id} className="gear-recipe">
              <div className="gear-item-line">
                <StoneIcon id={s.id} />
                <strong>{s.name}</strong>
              </div>
              <div className="gear-recipe-effects">{stoneDescription(s)}</div>
              <div className="gear-insert">
                {b.stones.map((v, i) => (
                  <Button
                    size="sm"
                    key={i}
                    aria-label={'Place ' + s.name + ' in slot ' + (i + 1)}
                    disabled={v === s.id}
                    onClick={() => putStone(s.id, i)}
                  >
                    {i + 1}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        {!count && (
          <Empty title="No matching entries">
            <Button
              size="sm"
              onClick={() => {
                updateQuery('')
                setFavoritesOnly(false)
              }}
            >
              Clear search
            </Button>
          </Empty>
        )}
        {count > 12 && (
          <div className="gear-between">
            <Button size="sm" disabled={!index} onClick={() => setPage(index - 1)}>
              <ChevronLeft size={15} />
              Previous
            </Button>
            <small className="muted">
              Page {index + 1} of {maxPage + 1}
            </small>
            <Button size="sm" disabled={index >= maxPage} onClick={() => setPage(index + 1)}>
              Next
              <ChevronRight size={15} />
            </Button>
          </div>
        )}
        <small className="muted">
          Three-stone sets persist unless the fourth stone completes another set. Amplified stones qualify for the same
          combinations. Flora and basic artifact effects use curated values.
        </small>
      </section>
      {picker && <Picker picker={picker} close={() => setPicker(undefined)} />}
    </div>
  )
}
