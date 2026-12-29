import { useState } from 'react'
import { Command } from 'cmdk'
import { Check, ChevronDown, Search } from 'lucide-react'
import { Popover } from 'radix-ui'
import { Button, Modal, Tabs } from '@/components/ui'
import { incompatibleWeapons, withClass, withSpecialization } from './build'
import { guildRanks, characterOptions,plannerClassOrder } from './character'
import { classEmblemUrl } from './itemArtwork'
import { usePlanner } from './shared'

export function SpecializationTabs() {
  const { b, change } = usePlanner()
  return (
    <Tabs
      className="char-spec"
      aria-label="Specialization"
      value={b.spec}
      options={characterOptions(b.cls,b.spec)}
      onChange={(value) => change(withSpecialization(b, value === 'Succession' ? value : 'Awakening'))}
    />
  )
}

export function CharacterClassPicker() {
  const { b, change } = usePlanner()
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState('')
  const pick = (cls: string) => {
    setOpen(false)
    if (cls === b.cls) return
    const retained = guildRanks(b.passives)
    if (
      b.addons.some((a) => a.skill || a.note || a.effects.some(Boolean)) ||
      Object.keys(b.passives ?? {}).some((key) => !retained?.[key]) ||
      incompatibleWeapons(b, cls).length ||
      ((b.cls === 'Shai' || cls === 'Shai') && b.gear.awake)
    )
      setPending(cls)
    else change(withClass(b, cls))
  }
  return (
    <div className="char-class-choice">
      <img src={classEmblemUrl(b.cls)} alt="" width={40} height={40} />
      <Popover.Root open={open} onOpenChange={setOpen}>
        <Popover.Trigger asChild>
          <Button className="char-class-trigger" aria-label="Class" aria-description={'Selected class, ' + b.cls}>
            {b.cls} <ChevronDown size={16} aria-hidden />
          </Button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            className="char-class-popover"
            sideOffset={2}
            align="start"
            collisionPadding={10}
            aria-label="Choose a class"
          >
            <Command label="Character class" loop>
              <div className="char-class-search">
                <Search size={16} aria-hidden />
                <Command.Input autoFocus placeholder="Search classes" aria-label="Search classes" />
              </div>
              <Command.List>
                <Command.Empty>No matching classes</Command.Empty>
                {plannerClassOrder.map((name) => (
                  <Command.Item key={name} value={name} onSelect={() => pick(name)}>
                    <img src={classEmblemUrl(name)} alt="" width={22} height={22} />
                    {name}
                    {b.cls === name && <Check size={16} aria-hidden />}
                  </Command.Item>
                ))}
              </Command.List>
            </Command>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
      <Modal
        className="char-class-confirm"
        open={!!pending}
        onOpenChange={(v) => {
          if (!v) setPending('')
        }}
        title={'Change class to ' + pending + '?'}
        description="Changing class resets class skills and skill add-ons, and unequips incompatible market weapons. Switching to or from Shai also changes the awakening slot. Guild passives are kept."
      >
        <div className="gear-actions">
          <Button onClick={() => setPending('')}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              change(withClass(b, pending))
              setPending('')
            }}
          >
            Change class
          </Button>
        </div>
      </Modal>
    </div>
  )
}
