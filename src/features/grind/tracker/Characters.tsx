import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ToggleGroup, Collapsible } from 'radix-ui'
import { FaChevronDown } from 'react-icons/fa6'
import { useSaved } from '@/lib/state'
import { calculate, initialLibrary, type Build } from '../../gear/build'
import { readLibrary } from '../../gear/validation'
import { characterBuilds } from '../../gear/characterBuilds'
import { loadoutKey, readShelf } from '../../gear/loadoutPresets'
import { crystalById, crystalIconId, crystalRarity } from '../../gear/crystals'
import { gearItemUrl } from '../../gear/itemArtwork'
import { lifeMastery } from '../../gear/lifeGear'
import { preferredSpec } from '../../gear/character'
import type { RunDetails, Session } from '../session'
import { ClassArt, FigureInput, Section, Tip } from './controls'
import { trackerClasses } from './locations'
import { specShort } from './stats'

export function usePlanner() {
  const [raw] = useSaved<unknown>('gear.builds.v1', null)
  const [shelf] = useSaved<unknown>(loadoutKey('crystals'), null)
  return useMemo(() => {
    const library = raw ? readLibrary(raw) : null
    const active = library?.builds.find((b) => b.id === library.active) ?? initialLibrary.builds[0]
    const crystals = shelf
      ? readShelf(shelf, 'crystals', active).entries.map(({ id, build }) => ({
          id,
          name: build.name,
          ids: build.crystals.filter(Boolean),
        }))
      : []
    const groups = library
      ? library.builds.flatMap((b) => {
          // A linked group represents a single character with several sets of equipment.
          const all = characterBuilds(library, b.id)
          if (all[0].id !== b.id) return []
          return [
            [...all]
              .sort((a, b) => Number(b.id === active.id) - Number(a.id === active.id))
              .map((build) => ({ build, stats: calculate(build) })),
          ]
        })
      : []
    for (const { build } of groups.flat()) {
      const ids = build.crystals.filter(Boolean)
      if (!ids.length || crystals.some((r) => r.ids.join() === ids.join())) continue
      crystals.push({ id: ('gear-' + build.id).slice(0, 80), name: build.name, ids })
    }
    return { groups, crystals }
  }, [raw, shelf])
}
export type Planner = ReturnType<typeof usePlanner>
type CrystalChoice = Planner['crystals'][number]
export function CrystalIcons({ ids }: { ids: number[] }) {
  const counts = new Map<number, number>()
  for (const id of ids) if (id) counts.set(id, (counts.get(id) ?? 0) + 1)
  return (
    <span className="gt-crystal-icons">
      {[...counts].map(([id, count]) => {
        const c = crystalById.get(id)
        if (!c) return null
        return (
          <Tip key={id} text={c.name + ' × ' + count}>
            <span data-grade={crystalRarity(id)}>
              <img alt={c.name} src={gearItemUrl(crystalIconId(id))} />
              <b>{count}</b>
            </span>
          </Tip>
        )
      })}
    </span>
  )
}
export function Crystals({
  planner,
  meta,
  update,
}: {
  planner: Planner
  meta: RunDetails
  update: (v: Partial<RunDetails>) => void
}) {
  const choices = [...planner.crystals]
  if (meta.crystalId && !choices.some((c) => c.id === meta.crystalId))
    choices.unshift({ id: meta.crystalId, name: meta.crystalName || 'Saved crystals', ids: meta.crystals ?? [] })
  function select(row?: CrystalChoice) {
    const crystalRate = row?.ids.reduce((sum, id) => sum + (crystalById.get(id)?.stats.drop ?? 0), 0)
    update({ crystalId: row?.id, crystalName: row?.name, crystals: row?.ids, crystalRate })
  }
  return (
    <Section title="Crystals" initial className="gt-entry-crystals">
      <button className="gt-preset" type="button" aria-pressed={!meta.crystalId} onClick={() => select()}>
        None
      </button>
      {choices.map((c) => (
        <button
          type="button"
          key={c.id}
          aria-pressed={meta.crystalId === c.id}
          className="gt-preset"
          onClick={() => select(c)}
        >
          <span>{c.name}</span>
          <CrystalIcons ids={c.id === meta.crystalId && meta.crystals ? meta.crystals : c.ids} />
        </button>
      ))}
      <Link className="gt-planner-link" target="_blank" rel="noopener" to="/crystal-planner">
        Crystal Planner ↗
      </Link>
    </Section>
  )
}
type Props = { planner: Planner; run: Session; patch: (p: Partial<Session>) => void }
type Rated = Planner['groups'][number][number]
const emptyGear = { gearId: undefined, gearName: undefined, gearScore: undefined }
export function Characters({ planner, run, patch }: Props) {
  const meta = run.tracker!
  const life = run.mode === 'life'
  const [styles, style] = useState<Record<string, Build['spec']>>({})
  const choose = (row: Rated, spec: Build['spec']) => {
    const { build, stats } = row
    style((prev) => ({ ...prev, [build.id]: spec }))
    patch({
      tracker: { ...meta, gearId: build.id, gearName: build.name, gearScore: stats.score },
      className: build.cls,
      character: build.character.slice(0, 40),
      spec,
      level: Math.min(75, build.level),
      ap: spec === 'Awakening' ? stats.aap : stats.ap,
      dp: stats.dp,
      ...(life ? { mastery: Math.round(lifeMastery(build, stats, run.skill)) } : {}),
    })
  }
  function pickSimple(name: string) {
    patch({
      tracker: { ...meta, ...emptyGear },
      className: name,
      character: '',
      spec: name ? preferredSpec(name) : '',
      ap: 0,
      dp: 0,
    })
  }
  function line(row: Rated, more = false) {
    const { build, stats } = row,
      selected = meta.gearId === build.id
    const spec =
      styles[build.id] ?? (selected && (run.spec === 'Succession' || run.spec === 'Awakening') ? run.spec : build.spec)
    const ap = selected ? run.ap : spec === 'Awakening' ? stats.aap : stats.ap
    const title = build.character || build.name
    return (
      <div key={build.id} className="gt-char-line" data-active={selected}>
        <button type="button" onClick={() => choose(row, spec)} aria-pressed={selected} title={build.name}>
          <ClassArt name={build.cls} size={24} />
          <span>{title}</span>
        </button>
        <ToggleGroup.Root
          className="gt-spec-buttons"
          value={spec}
          type="single"
          aria-label={'Specialization for ' + title}
          onValueChange={(v) => choose(row, (v || spec) as Build['spec'])}
        >
          {(['Awakening', 'Succession'] as const).map((s) => (
            <ToggleGroup.Item key={s} value={s} aria-label={s + ' · ' + title}>
              {specShort(s)}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
        {more ? (
          <Collapsible.Trigger className="gt-char-stats">
            {life
              ? Math.round(lifeMastery(build, stats, run.skill)) + ' Mastery'
              : ap + 'AP / ' + (selected ? (meta.gearScore ?? stats.score) : stats.score) + 'GS'}
            <FaChevronDown />
          </Collapsible.Trigger>
        ) : (
          <button className="gt-char-stats" type="button" onClick={() => choose(row, spec)}>
            {life
              ? Math.round(lifeMastery(build, stats, run.skill)) + ' Mastery'
              : ap + 'AP / ' + (selected ? (meta.gearScore ?? stats.score) : stats.score) + 'GS'}
          </button>
        )}
      </div>
    )
  }
  return (
    <section className="gt-character-panel">
      <h3>Characters</h3>
      <div className="gt-character-body">
        <p>
          <i>Gear Planner Characters</i>
        </p>
        <div className="gt-char-list">
          {planner.groups.map((group) => {
            const primary = group.find((row) => row.build.id === meta.gearId) ?? group[0]
            return (
              <Collapsible.Root key={group[0].build.id}>
                {line(primary, group.length > 1)}
                {group.length > 1 && (
                  <Collapsible.Content className="gt-builds">
                    {group.map((row) => (
                      <button
                        key={row.build.id}
                        type="button"
                        aria-pressed={primary.build.id === row.build.id}
                        onClick={() => choose(row, row.build.spec)}
                      >
                        {row.build.name}
                        <b>
                          {row.stats.sheet}AP / {row.stats.score}GS
                        </b>
                      </button>
                    ))}
                  </Collapsible.Content>
                )}
              </Collapsible.Root>
            )
          })}
          {!planner.groups.length && (
            <Link className="gt-planner-link" to="/character/default" target="_blank" rel="noopener">
              Create a character in Gear Planner ↗
            </Link>
          )}
          {meta.gearId && !planner.groups.flat().some((row) => row.build.id === meta.gearId) && (
            <div className="gt-missing-build">
              <ClassArt name={run.className} />
              {meta.gearName} · {run.ap}AP / {meta.gearScore}GS
            </div>
          )}
        </div>
        <p>Simple Character</p>
        <ToggleGroup.Root
          type="single"
          className="gt-simple-classes"
          aria-label="Simple Character"
          value={meta.gearId ? '' : run.className}
          onValueChange={pickSimple}
        >
          {trackerClasses.map((name) => (
            <Tip text={name} key={name}>
              <ToggleGroup.Item value={name} aria-label={name}>
                <ClassArt name={name} size={24} />
              </ToggleGroup.Item>
            </Tip>
          ))}
        </ToggleGroup.Root>
        {!meta.gearId && run.className && (
          <div className="gt-simple-config">
            <ToggleGroup.Root
              className="gt-spec-buttons"
              type="single"
              value={run.spec}
              onValueChange={(spec) => patch({ spec: spec as Session['spec'] })}
              aria-label="Specialization"
            >
              <ToggleGroup.Item value="Awakening">Awak</ToggleGroup.Item>
              <ToggleGroup.Item value="Succession">Succ</ToggleGroup.Item>
            </ToggleGroup.Root>
            <FigureInput label="Character AP" suffix="AP" max={9999} value={run.ap} onChange={(ap) => patch({ ap })} />
            <FigureInput label="Character DP" suffix="DP" max={9999} value={run.dp} onChange={(dp) => patch({ dp })} />
          </div>
        )}
        <p>Select no character</p>
        <button
          type="button"
          className="gt-preset"
          aria-label="No character"
          aria-pressed={!run.className && !meta.gearId && !run.character}
          onClick={() => pickSimple('')}
        >
          None
        </button>
      </div>
    </section>
  )
}
