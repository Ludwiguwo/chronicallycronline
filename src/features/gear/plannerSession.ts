import { useState, type SetStateAction } from 'react'
import { createStore, useStore } from 'zustand'
import { guestDuel, type AttackAdjustments, type DuelSettings, type Modifier } from './combat'
import { usePlanner } from './shared'
import type { Build } from './build'
import type { WheelSlot } from './GearWheel'
import type { LifeSlot } from './lifeBuilderItems'
import type { LoadoutEntry, LoadoutKind } from './loadoutPresets'

export type PresetDraft = { buildId: string; kind: LoadoutKind; entry: LoadoutEntry; draft: Build }
export const tuning: AttackAdjustments = { critical: 100, back: 0, extraAP: 0 }
export const exampleModifiers: Partial<Record<Modifier, number>> = { back: 10 }
type Session = {
  combatSlot?: WheelSlot
  lifeSlot: LifeSlot
  screenshotMasteries: Map<string, string[]>
  drafts: PresetDraft[]
  duel: Partial<DuelSettings>
  magic: Pick<DuelSettings, 'dr' | 'evasion'>
  modifiers: Partial<Record<Modifier, number>>
  left: AttackAdjustments
  right: AttackAdjustments
  debuff: string
  extraDebuff: number
  zoneExtraAP: number
}

// Each mounted planner owns its own store. In-progress choices survive
// planner navigation without going into user saves, links or exports.
export function createPlannerSession() {
  return createStore<Session>(() => ({
    lifeSlot: 'armor',
    screenshotMasteries: new Map(),
    drafts: [],
    duel: guestDuel,
    magic: {},
    modifiers: exampleModifiers,
    left: tuning,
    right: tuning,
    debuff: '20',
    extraDebuff: 0,
    zoneExtraAP: 0,
  }))
}
export function useSessionField<K extends keyof Session>(key: K) {
  const { session, draftSession } = usePlanner()
  const [local] = useState(() => session ?? createPlannerSession())
  // Both wheels highlight the same slot. A detached comparison only needs
  // its own store for unfinished preset edits.
  const store = key === 'drafts' && draftSession ? draftSession : (session ?? local)
  const value = useStore(store, (s) => s[key])
  const update = (action: SetStateAction<Session[K]>) =>
    store.setState((current) => {
      const next = typeof action === 'function' ? action(current[key]) : action
      return { ...current, [key]: next }
    })
  return [value, update] as const
}
