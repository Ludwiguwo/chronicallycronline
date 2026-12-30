import { addonSkills, type AddonSkill, type AddonSkillStyle } from './loadoutSkills'
import type { Spec } from './character'
import { gearItemUrl } from './itemArtwork'
import { addonKey, blankAddon, skillKey, type Addon } from './addons'
import { addonChoices } from './addonPopularity'
import { findSkill } from './skillCatalog'
import patchSkills from './catalog/patchSkills.json'
export { skillKey }

// Only known, local basenames are used. Build names and typed skill names
// are never interpolated into an asset URL.
const boundIcons: Record<number, string> = {
  [-1]: 'skillandexp_up.webp',
  [-2]: 'skillandexp_up.webp',
  [-3]: 'wisdomoflife_up.webp',
  [-4]: 'battlepower_up.webp',
  [-5]: '00761892.webp',
  [-6]: '00761892.webp',
  [-7]: '00761892.webp',
  [-8]: '00761895.webp',
  [-9]: '00761895.webp',
  [-10]: '00761895.webp',
  [-11]: '00750298.webp',
  [-12]: '00750298.webp',
  [-13]: '00017646.webp',
  [-14]: '00018925.webp',
  [-15]: 'skillandexp_up.webp',
  [-16]: 'skillandexp_up.webp',
  [-17]: 'pioneerstime_up.webp',
  [-18]: 'skillandexp_up.webp',
  [-19]: 'wisdomoflife_up.webp',
  [-20]: 'wisdomoflife_up.webp',
  [-21]: 'wisdomoflife_up.webp',
  [-22]: 'wisdomoflife_up.webp',
  [-23]: '00761892.webp',
  [-24]: '00017560.webp',
  [-25]: '01000942.webp',
  [-26]: '000890587.webp',
  [-27]: '00750298.webp',
  [-28]: '000175723.webp',
  [-29]: '00768436.webp',
  [-30]: '000890109.webp',
  [-31]: 'inhouse_dpfo_birthdaycake_01.webp',
  [-32]: 'inhouse_cash_cucubird.webp',
  [-33]: '00752488.webp',
  [-34]: '01000269.webp',
  [-35]: '00768898.webp',
  [-36]: '00860441.webp',
  [-37]: '00768437.webp',
  [-38]: '00616406.webp',
  [-39]: 'mansion_dpf_event_halloween_deco_23_combat.webp',
  [-40]: '000760681.webp',
  [-41]: '00016629.webp',
  [-42]: '00752450.webp',
  [-43]: '01000407.webp',
  [-44]: 'inhouse_dpfo_furry_dragon_deco_02.webp',
  [-45]: '00767162.webp',
  [-46]: '01000258.webp',
  [-47]: '00043831.webp',
  [-48]: '00768435.webp',
  [-49]: '00768436.webp',
  [-50]: 'inhouse_cash_cucubird.webp',
  [-51]: '00750298.webp',
  [-52]: '00761895.webp',
  [-53]: '00767162.webp',
  [-54]: '00761895.webp',
  [-55]: 'inhouse_dpfo_birthdaycake_3333.webp',
  [-56]: 'inhouse_dpfo_birthdaycake_3333.webp',
  [-57]: 'inhouse_cash_cucubird.webp',
  [-58]: 'inhouse_cash_cucubird.webp',
  [-59]: 'horse_windhowling.webp',
  [-60]: 'horse_earthhowling.webp',
  [-61]: 'horse_oceanhowling.webp',
  [-62]: '00768064.webp',
  [-63]: '00042569.webp',
  [-64]: '00750490.webp',
  [-65]: '00015994.webp',
  [-66]: '00016512.webp',
  [-67]: '00015993.webp',
  [-68]: '00015995.webp',
  [-69]: '00752051.webp',
  [-70]: '00752048.webp',
  [-71]: '00752047.webp',
  [-72]: '00752051.webp',
  [-73]: '00752049.webp',
  [-74]: '00757031.webp',
  [-75]: '00752050.webp',
  [-76]: '00000610.webp',
  [-77]: '00000634.webp',
  [-78]: '00000636.webp',
  [-79]: '00000642.webp',
  [-80]: '00000608.webp',
  [-81]: '00000614.webp',
  [-82]: '00000616.webp',
  [-83]: '00000618.webp',
  [-84]: '00000624.webp',
  [-85]: '00000626.webp',
  [-86]: '00000628.webp',
  [-87]: '00000630.webp',
  [-88]: '00000638.webp',
  [-89]: '00000650.webp',
  [-90]: '00000656.webp',
  [-91]: '00000658.webp',
  [-92]: '00000745.webp',
  [-93]: '00000765.webp',
  [-94]: '00000607.webp',
  [-95]: '00000609.webp',
  [-96]: '00000613.webp',
  [-97]: '00000615.webp',
  [-98]: '00000617.webp',
  [-99]: '00000623.webp',
  [-100]: '00000625.webp',
  [-101]: '00000627.webp',
  [-102]: '00000629.webp',
  [-103]: '00000633.webp',
  [-104]: '00000635.webp',
  [-105]: '00000637.webp',
  [-106]: '00000641.webp',
  [-107]: '00000649.webp',
  [-108]: '00000655.webp',
  [-109]: '00000657.webp',
  [-110]: '00000744.webp',
  [-111]: '00000764.webp',
  [-112]: '00000512.webp',
  [-113]: '00000606.webp',
  [-114]: '00000640.webp',
  [-115]: '00000620.webp',
  [-116]: '00000644.webp',
  [-117]: '00000646.webp',
  [-118]: '00000648.webp',
  [-119]: '00000654.webp',
  [-120]: '00000785.webp',
  [-121]: '00001359.webp',
  [-122]: '00000605.webp',
  [-123]: '00000619.webp',
  [-124]: '00000639.webp',
  [-125]: '00000643.webp',
  [-126]: '00000645.webp',
  [-127]: '00000647.webp',
  [-128]: '00000653.webp',
  [-129]: '00000784.webp',
  [-130]: '00001356.webp',
  [-131]: '00001159.webp',
  [-132]: '00001358.webp',
  [-133]: '00001158.webp',
  [-134]: '00000612.webp',
  [-135]: '00001355.webp',
  [-136]: '00000660.webp',
  [-137]: '00000602.webp',
  [-138]: '00000622.webp',
  [-139]: '00000632.webp',
  [-140]: '00000652.webp',
  [-141]: '00000662.webp',
  [-142]: '00000736.webp',
  [-143]: '00000752.webp',
  [-144]: '00000756.webp',
  [-145]: '00000776.webp',
  [-146]: '00000780.webp',
  [-147]: '00001353.webp',
  [-148]: '00001357.webp',
  [-149]: '00000601.webp',
  [-150]: '00000611.webp',
  [-151]: '00000621.webp',
  [-152]: '00000631.webp',
  [-153]: '00000651.webp',
  [-154]: '00000659.webp',
  [-155]: '00000661.webp',
  [-156]: '00000663.webp',
  [-157]: '00000751.webp',
  [-158]: '00000755.webp',
  [-159]: '00000775.webp',
  [-160]: '00000779.webp',
  [-161]: '00001352.webp',
  [-162]: '00001354.webp',
  [-163]: 'inhouse_z_booty_blacknesswolfhead_01.webp',
  [-164]: 'inhouse_z_booty_boar_01.webp',
  [-165]: 'inhouse_z_booty_blacknesswolfhead_01.webp',
  [-166]: 'inhouse_z_booty_wizardmask_01.webp',
  [-167]: 'inhouse_z_booty_blacknesswolfhead_01.webp',
  [-168]: '00768437.webp',
  [-169]: '00017646.webp',
  [-170]: '00768435.webp',
  [-171]: '00000737.webp',
  [-172]: '00000738.webp',
  [-173]: '00000739.webp',
  [-174]: '00018480.webp',
  [-175]: '00018480.webp',
  [-176]: '00018480.webp',
  [-177]: '00018480.webp',
  [-178]: '00018480.webp',
  [-179]: '65.webp',
  [-180]: '62.webp',
  [-181]: '63.webp',
  [-182]: '64.webp',
  [-183]: '61.webp',
}
export function buffIconUrl(id: number) {
  return id > 0 ? gearItemUrl(id) : boundIcons[id] ? '/gear/buffs/' + boundIcons[id] : undefined
}

export function skillGroups(cls: string, spec: Spec) {
  const catalogue = Object.hasOwn(addonSkills, cls) ? addonSkills[cls] : undefined
  if (!catalogue) return []
  const styles: AddonSkillStyle[] = catalogue.All
    ? ['All']
    : spec === 'Succession' && catalogue.Succession?.length
      ? ['Succession']
      : ['Main', 'Awakening']
  return styles.flatMap((style) => {
    const skills = catalogue[style]
    return skills?.length ? [{ style, skills }] : []
  })
}

const indexed = new Map<string, Map<string, AddonSkill>>()
for (const [cls, groups] of Object.entries(addonSkills)) {
  const byName = new Map<string, AddonSkill>()
  for (const entries of Object.values(groups))
    for (const skill of entries) {
      byName.set(skillKey(skill[0]), skill)
    }
  if (cls === 'Drakania') {
    // Keep only unambiguous unqualified aliases for older manually entered names.
    for (const name of ['Extinction', 'Flow: Concealed Claw']) {
      const qualified = byName.get(skillKey('Hexeblood: ' + name))
      if (qualified) byName.set(skillKey(name), qualified)
    }
  }
  indexed.set(cls, byName)
}
export const skillForName = (cls: string, name: string) => indexed.get(cls)?.get(skillKey(name))

// Patch names, rank-specific artwork and freeform variants are independent
// of the skills that accept a public add-on code. Keep them out of indexed.
type PatchSkill = { id: number; sprite: string }
const patchIndex = new Map<string, Map<string, PatchSkill>>()
for (const [cls, entries] of Object.entries(patchSkills)) {
  const rows = new Map<string, PatchSkill>()
  for (const [name, id, sprite, rank] of entries as [string, number, string, string?][]) {
    rows.set(skillKey(name) + (rank ? ':' + rank : ''), { id, sprite })
  }
  patchIndex.set(cls, rows)
}

export function patchSkillForName(cls: string, name: string) {
  const rows = patchIndex.get(cls)
  if (!rows) return
  const key = skillKey(findSkill(cls, name)?.name ?? name)
  const rank = name
    .trim()
    .match(/\s+(II|III|IV)$/i)?.[1]
    .toUpperCase()
  return (rank && rows.get(key + ':' + rank)) || rows.get(key)
}

export function skillIconUrl(cls: string, name: string) {
  const patch = patchSkillForName(cls, name)
  if (patch) return '/gear/skills/patch/' + patch.sprite + '.webp'
  const skill = skillForName(cls, name) ?? skillForName(cls, findSkill(cls, name)?.name ?? '')
  return skill ? '/gear/skills/' + skill[2] + '.webp' : undefined
}

// Changing the preset's specialization keeps shared skills in place. A
// character switching weapon style can still use a preset unchanged.
export function specializationAddons(cls: string, spec: Spec, rows: Addon[]) {
  const available = new Set(
    skillGroups(cls, spec).flatMap(({ style, skills }) =>
      addonChoices(cls, style, skills).map(({ name, variant }) => addonKey({ skill: name, variant })),
    ),
  )
  return rows.map((row) => {
    const skill = skillForName(cls, row.skill)
    // Keep custom rotation notes and legacy names with no catalog entry.
    if (!skill || available.has(addonKey({ skill: skill[0], variant: row.variant }))) return row
    return blankAddon()
  })
}
