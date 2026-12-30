import { useMemo, useState } from 'react'
import { Tabs, ToggleGroup } from 'radix-ui'
import { BuilderViewport, useBuilderViewport, useSingleColumn, type BuilderView } from './plannerViewport'
import { ChartNoAxesColumn, Pencil, Sword } from 'lucide-react'
import { useSaved } from '@/lib/state'
import { usePlanner } from './shared'
import { BuilderTabs } from './BuilderTabs'
import { withPiece, withArtifact } from './build'
import { isHunting, slots, type Slot } from './equipment'
import { GearWheel, type WheelSlot, type ExtraSlot } from './GearWheel'
import { EquipmentEditor } from './EquipmentEditor'
import { BuildHeader } from './BuildHeader'
import { BuildList, BuildScore } from './BuildList'
import { ChannelBlessings } from './ChannelBlessings'
import { JournalPanel } from './CharacterPage'
import { CrystalPanel } from './CrystalPage'
import { ArtifactPanel } from './ArtifactsPage'
import { ConsumablePanel } from './ConsumablesPage'
import { AddonPanel } from './AddonsPage'
import { activeLoadout, currentId, readShelf } from './loadoutPresets'
import LifeBuilder from './LifeBuilder'
import StatsRail from './StatsRail'
import './builder.css'
import './equipment-editor.css'
export { EquipmentEditor } from './EquipmentEditor'
export { PieceIcon, StatEditor } from './EquipmentAdjustments'

const tabs = ['Equipment', 'Journals', 'Crystals', 'Consumables', 'Addons'] as const
type Panel = (typeof tabs)[number]

function CombatBuilder({ active, setActive }: { active: Panel; setActive: (v: Panel) => void }) {
  const { b, change } = usePlanner()
  const { view, edit } = useBuilderViewport()
  const [selected, select] = useState<WheelSlot>(isHunting(b.gear.main?.listing) ? 'main' : 'helmet')
  const [socket, setSocket] = useState<0 | 1 | 2 | 3>()
  const [opened, markOpen] = useState<string | undefined>(b.id)
  if (opened && opened !== b.id) markOpen(undefined)
  const [selection, setSelection] = useState(0)
  const [rawShelf] = useSaved<unknown>('gear.loadouts.crystals.v1', null)
  const crystal = useMemo(() => activeLoadout(readShelf(rawShelf, 'crystals', b), b, 'crystals'), [rawShelf, b])
  const open = (slot: WheelSlot, socket?: 0 | 1 | 2 | 3) => {
    edit?.()
    markOpen(b.id)
    select(slot)
    setSocket(socket)
    setActive('Equipment')
    setSelection((n) => n + 1)
  }
  const remove = (slot: WheelSlot) => {
    if (slots.includes(slot as Slot)) change(withPiece(b, slot as Slot, undefined))
    else if (slot === 'artifact1' || slot === 'artifact2') change(withArtifact(b, slot === 'artifact1' ? 0 : 1, ''))
    else {
      const extras = { ...b.extras }
      delete extras[slot]
      change({ extras })
    }
  }
  const missing: Partial<Record<Panel, boolean>> = {
    Journals: !b.journal.length,
    Crystals: !b.crystals.some(Boolean),
    Consumables: !b.session.ids.length,
  }
  return (
    <>
      <div className="gp-builder-left">
        <section className="gp-combat-card gear-loadout">
          <BuildHeader />
          <GearWheel
            build={b}
            selected={selected}
            onSlot={open}
            onExtra={open}
            onArtifact={(i) => open(i === 0 ? 'artifact1' : 'artifact2')}
            onStone={(i) => open(i < 2 ? 'artifact1' : 'artifact2', i)}
            onCrystals={() => {
              edit?.()
              setActive('Crystals')
            }}
            onClearStone={(i) => change({ stones: b.stones.toSpliced(i, 1, 0) })}
            onUnequip={remove}
            crystalName={crystal && crystal.id !== currentId ? crystal.build.name : undefined}
            onBlessing={(key) =>
              change({ blessings: { sun: false, moon: false, ...b.blessings, [key]: !b.blessings?.[key] } })
            }
          />
          <BuildScore />
        </section>
        <BuildList />
        <ChannelBlessings />
      </div>
      {(!view || view === 'Edit') && (
        <Tabs.Root value={active} onValueChange={(v) => setActive(v as Panel)} className="gp-center">
          <BuilderTabs names={tabs} missing={missing} />
          <Tabs.Content value="Equipment" className="gp-center-panel" key={b.id + '-' + selection}>
            {selected === 'artifact1' || selected === 'artifact2' ? (
              <ArtifactPanel
                slot={selected === 'artifact1' ? 0 : 1}
                socket={opened ? socket : undefined}
                autoOpen={!!opened}
              />
            ) : (
              <EquipmentEditor autoOpen={!!opened} slot={selected as Slot | ExtraSlot} />
            )}
          </Tabs.Content>
          <Tabs.Content value="Journals" className="gp-center-panel">
            <JournalPanel />
          </Tabs.Content>
          <Tabs.Content value="Crystals" className="gp-center-panel">
            <CrystalPanel />
          </Tabs.Content>
          <Tabs.Content value="Consumables" className="gp-center-panel">
            <ConsumablePanel />
          </Tabs.Content>
          <Tabs.Content value="Addons" className="gp-center-panel">
            <AddonPanel />
          </Tabs.Content>
        </Tabs.Root>
      )}
    </>
  )
}

export default function EquipmentPage() {
  const { b, library } = usePlanner()
  const [active, setActive] = useState<Panel>('Equipment')
  const lifePanel = active === 'Crystals' || active === 'Consumables' ? active : 'Equipment'
  if (b.kind === 'life' && lifePanel !== active) setActive(lifePanel)
  const count = library.builds.length
  const mobile = useSingleColumn()
  const [view, setView] = useState<BuilderView>('Gear')
  const [fromSlot, setFromSlot] = useState(false)
  const [wasMobile, setWasMobile] = useState(mobile)
  if (wasMobile !== mobile) {
    setWasMobile(mobile)
    // Keep an open preset dialog mounted when a resize collapses the
    // desktop columns. Its unsaved editor and comparison live in Edit.
    if (mobile && active !== 'Equipment') {
      setFromSlot(false)
      setView('Edit')
    }
  }
  const go = (next: BuilderView, fromWheel = false) => {
    setFromSlot(fromWheel)
    setView(next)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }
  return (
    <BuilderViewport.Provider value={mobile ? { view, fromSlot, edit: () => go('Edit', true) } : {}}>
      <div className="gp-desk" data-kind={b.kind ?? 'combat'} data-view={mobile ? view : undefined}>
        {b.kind === 'life' ? (
          <LifeBuilder key={count} builds={<BuildList />} panel={lifePanel} setPanel={setActive} />
        ) : (
          <CombatBuilder key={count} active={active} setActive={setActive} />
        )}
        <StatsRail />
        {mobile && (
          <ToggleGroup.Root
            type="single"
            className="gp-mobile-tabs"
            value={view}
            aria-label="Gear planner panels"
            onValueChange={(value) => {
              if (value) go(value as BuilderView)
            }}
          >
            {(
              [
                ['Gear', Sword],
                ['Edit', Pencil],
                ['Stats', ChartNoAxesColumn],
              ] as const
            ).map(([name, Icon]) => (
              <ToggleGroup.Item key={name} value={name}>
                <Icon size={18} />
                {name}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        )}
      </div>
    </BuilderViewport.Provider>
  )
}
