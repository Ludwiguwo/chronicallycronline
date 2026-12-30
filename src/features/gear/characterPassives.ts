import { z } from 'zod'
import type { Spec } from './character'
import { add, entries, statNames, unit, type Stat, type Stats } from './stats'

// Bonuses are incremental per rank.
export type Passive = {
  key: string
  name: string
  category: 'guild' | 'common' | 'class' | 'succession'
  ranks: { level: number; reward: Stats }[]
}
type PassiveBuild = {
  cls: string
  spec: Spec
  level: number
  passives?: Record<string, number>
}

// The combat model includes hidden defense in each total. The stat panel
// uses the corresponding hidden subset to break that number down.
function defenseTotals(reward: Stats): Stats {
  const totals = { ...reward }
  if (reward.hiddenDr) totals.dr = (reward.dr ?? 0) + reward.hiddenDr
  if (reward.hiddenEva) totals.eva = (reward.eva ?? 0) + reward.hiddenEva
  return totals
}

function skill(
  key: string,
  name: string,
  levels: number | number[],
  reward: Stats | ((rank: number) => Stats),
  category: Passive['category'] = 'class',
): Passive {
  const ranks = (typeof levels === 'number' ? [levels] : levels).map((level, i) => ({
    level,
    reward: defenseTotals(typeof reward === 'function' ? reward(i + 1) : reward),
  }))
  return { key, name, category, ranks }
}

const guild = [1, 1, 1, 1, 1]
export const guildPassives = [
  skill('dr', 'Flame of Protection', guild, { dr: 1 }, 'guild'),
  skill('hp', 'Flame of Life', guild, { hp: 20 }, 'guild'),
  skill('hap', 'Battle Roar', guild, { ap: 1 }, 'guild'),
  skill('hev', 'Keen Insight', guild, { hiddenEva: 4 }, 'guild'),
  skill('acc', 'Furious Roar', guild, { accuracy: 4 }, 'guild'),
]
const training = Array.from({ length: 20 }, (_, i) => (i + 1) * 3)
const advanced = [56, 57, 58, 59, 60]
const whiz = [1, 15, 30, 45, 60]

export const commonPassives = [
  skill(
    'common_skill_1702',
    'Infinite Mastery',
    [50, 51, 52, 53, 54, 55],
    (rank) => ({ hp: rank === 6 ? 200 : 100, accuracy: 18 }),
    'common',
  ),
  skill('pkm_skill_2072', 'Skilled Hunter', advanced, { monster: 3 }, 'common'),
  skill('common_skill_18705', 'Unyielding Might', 62, { special: 1 }, 'common'),
]

const fitnessTraining = skill('phm_skill_0591', 'Fitness Training', training, (rank) => ({
  dr: rank % 2 ? 0 : 2,
  hp: 15,
}))
const swordTraining = [
  skill('pkm_skill_0001', 'Sword Training', training, (rank) => ({ ap: rank % 2 || rank > 16 ? 1 : 0, hiddenEva: 2 })),
  skill('pkm_skill_0407', 'Force of the Sword', 20, { crit: 5 }),
  skill('pkm_skill_1327', 'Precise Martial Arts', 40, { ap: 5 }),
]
const killerTraining = [
  skill('pnw_skill_1629', 'Killer Training', training, (rank) => ({ ap: rank % 2 || rank > 16 ? 1 : 0, hiddenEva: 2 })),
  skill('pnw_skill_1649', 'Shining Blade', 20, { attackSpeed: 10 }),
]
const magicTraining = (ap: number) => [
  skill('pwm_skill_0797', 'Mind Training', training, (rank) => ({
    castSpeed: 0.5,
    ap: rank % 3 === 1 || rank === 20 ? 1 : 0,
  })),
  skill('pwm_skill_0817', 'Magic Power Boost', 20, { ap }),
  skill('pwm_skill_4936', 'Burning Pulse', 56, { crit: 2, ap: 1 }, 'succession'),
  skill('pwm_skill_4937', 'Freezing Gaze', 57, { ap: 1, hiddenEva: 8 }, 'succession'),
  skill('pwm_skill_4938', 'Luminous Touch', 58, { crit: 2, ap: 1 }, 'succession'),
  skill('pwm_skill_4939', 'Magnificent Steps', 59, { dr: 2, eva: 2, ap: 1 }, 'succession'),
]

// The file stems identify the illustrations visible in the public character
// planner. Shared artwork can have different effects, e.g. Magic Power Boost.
export const classPassives: Record<string, Passive[]> = {
  Warrior: [
    fitnessTraining,
    skill('phm_skill_0716', 'Soul of Warrior', 20, { attackSpeed: 10 }),
    skill('phm_skill_4071', 'Prime: Fitness Training', advanced, (rank) => ({ dr: rank }), 'succession'),
  ],
  Ranger: [
    skill('pew_skill_0344', 'Wind of the Spirit', 20, { move: 10 }),
    skill('pew_skill_1001', 'Spirit Healing', training, (rank) => ({ ap: 1, stamina: rank <= 10 ? 10 : 20 })),
    skill('pew_skill_4108', 'Prime: Wind of the Spirit', 56, { stamina: 300 }, 'succession'),
    skill('pew_skill_4109', "Prime: Spirit's Blessing", advanced, (rank) => ({ ap: rank < 4 ? 2 : 3 }), 'succession'),
  ],
  Sorceress: [
    skill('phw_skill_0044', 'Dark Maneuver', training, (rank) => ({ hiddenEva: 2, stamina: rank <= 10 ? 5 : 10 })),
    skill('phw_skill_0346', 'Dark Bound', 20, { ap: 5 }),
    skill('phw_skill_4586', 'Prime: Dark Manipulation', advanced, { ap: 1 }, 'succession'),
    skill('phw_skill_4591', 'Prime: Agent of Abyss', 56, { stamina: 100, resource: 200 }, 'succession'),
  ],
  Berserker: [
    skill('pgm_skill_0345', 'Fort of Giant', 20, { hp: 250 }),
    skill('pgm_skill_0267', 'Seizing Fear', training, (rank) => ({ dr: rank % 2 ? 0 : 2, accuracy: 1 })),
    skill('pgm_skill_5412', 'Prime: Fort of Giant', 56, { hp: 350 }, 'succession'),
    skill(
      'pgm_skill_5413',
      'Prime: Seizing Fear',
      advanced,
      (rank) => ({ crit: [1, 0, 2, 0, 1][rank - 1], accuracy: rank % 2 ? 0 : 1 }),
      'succession',
    ),
  ],
  Tamer: [
    skill('pbw_skill_0244', "Fortune's Blessing", 20, { hp: 50, weight: 25, ap: 5 }),
    skill('pbw_skill_4863', 'Bestial Instincts', training, { accuracy: 1, stamina: 5 }),
    skill('pbw_skill_4478', "Prime: Fortune's Blessing", advanced, { hp: 50, ap: 1 }, 'succession'),
  ],
  Musa: [
    ...swordTraining,
    skill(
      'pkm_skill_4735',
      "Prime: Wanderer's Blade",
      advanced,
      (rank) => ({ critLevel: [1, 1, 2, 2, 4][rank - 1] }),
      'succession',
    ),
  ],
  Maehwa: [
    ...swordTraining,
    skill(
      'pkm_skill_4171',
      'Prime: Sharp Blade',
      advanced,
      (rank) => ({ accuracy: [4, 4, 4, 8, 12][rank - 1] }),
      'succession',
    ),
    skill('pkm_skill_4176', 'Prime: Blooming Stride', 56, { ignoreStun: 5 }, 'succession'),
  ],
  Valkyrie: [
    fitnessTraining,
    skill('pvw_skill_0717', 'Noble Vow', 20, { castSpeed: 10 }),
    skill('pvw_skill_4136', 'Prime: Holy Prayer', advanced, (rank) => ({ dr: rank }), 'succession'),
    skill('pvw_skill_4141', 'Prime: Noble Will', 56, { hp: 500 }, 'succession'),
  ],
  Kunoichi: [
    ...killerTraining,
    skill('pnw_skill_4632', 'Prime: Shadow Brand', 56, { move: 5 }, 'succession'),
    skill('pnw_skill_4633', 'Prime: Shadow Embrace', advanced, { critLevel: 1, ap: 1 }, 'succession'),
  ],
  Ninja: [
    ...killerTraining,
    skill('pnw_skill_4693', 'Prime: Shadow Blade', 56, { attackSpeed: 3 }, 'succession'),
    skill('pnw_skill_4695', 'Prime: Mantle of Darkness', advanced, { ap: 1, hiddenEva: 4 }, 'succession'),
  ],
  Wizard: magicTraining(29),
  Witch: magicTraining(24),
  'Dark Knight': [
    skill('pdew_skill_2306', 'Spirit Combustion', training, (rank) => ({
      accuracy: 1,
      ap: [0, 1, 0, 2][(rank - 1) % 4],
    })),
    skill('pdew_skill_3299', 'Spirit Consumption', 15, { stamina: 300, resource: 150 }),
    skill('pdew_skill_4782', 'Prime: Wind of the Spirit', 56, { move: 5 }, 'succession'),
    skill(
      'pdew_skill_4783',
      'Prime: Spirit Refinement',
      advanced,
      (rank) => ({ ap: [1, 1, 2, 2, 3][rank - 1] }),
      'succession',
    ),
  ],
  Striker: [
    skill('pcm_skill_2453', 'Mountain Aura', training, (rank) => ({ dr: rank % 2 ? 0 : 2, crit: 1 })),
    skill('pcm_skill_2473', 'Howling Wolf', 20, { hiddenEva: 40 }),
    skill(
      'pcm_skill_5331',
      'Prime: Hidden Predator',
      advanced,
      (rank) => ({ hp: [10, 10, 20, 20, 40][rank - 1], crit: 1 }),
      'succession',
    ),
  ],
  Mystic: [
    skill('pcw_skill_2592', 'Mountain Aura', training, (rank) => ({ dr: rank % 2 ? 0 : 2, crit: 1 })),
    skill('pcw_skill_2665', 'Howling Wolf', 20, { hiddenEva: 40 }),
    skill('pcw_skill_5376', 'Prime: Mountain Flow', 56, { attackSpeed: 2, move: 2 }, 'succession'),
    skill('pcw_skill_5377', 'Prime: Mountain Aura', advanced, { ap: 1 }, 'succession'),
  ],
  Lahn: [
    skill('psw_skill_3234', 'Zephyr', training, (rank) => ({ attackSpeed: 0.5, ap: rank % 2 || rank > 16 ? 1 : 0 })),
    skill('psw_skill_3254', 'Blooming Affinity', 15, { hp: 150 }),
    skill('psw_skill_4886', 'Prime: Silk Flower', 56, { hiddenEva: 20 }, 'succession'),
    skill(
      'psw_skill_4888',
      'Prime: Blooming Aroma',
      advanced,
      (rank) => ({ hp: [10, 10, 20, 20, 40][rank - 1], ap: [1, 1, 2, 2, 2][rank - 1] }),
      'succession',
    ),
  ],
  Archer: [
    skill('pem_skill_3381', 'Grace of Sylvia', training, { accuracy: 1, ap: 1 }),
    skill('pem_skill_3414', 'Wind of the Spirit', 20, { move: 10 }),
  ],
  Shai: [
    skill('plw_skill_4154', 'Gathering Whiz', whiz, { gatheringExp: 1 }),
    skill('plw_skill_4159', 'Alchemy Whiz', whiz, { alchemyExp: 1 }),
  ],
  Guardian: [
    skill('pgw_skill_5016', 'Bone Freezing Wind', training, { ap: 1 }),
    skill(
      'pgw_skill_5216',
      'Prime: Frostbitten Axe',
      advanced,
      (rank) => ({ hp: 30, ap: rank < 5 ? 2 : 4 }),
      'succession',
    ),
    skill('pgw_skill_5221', 'Prime: Black Blood Blessing', 12, { hiddenDr: 10 }, 'succession'),
  ],
  Hashashin: [
    skill('pam_skill_5569', 'Pilgrim of the Sands', training, (rank) => ({
      attackSpeed: rank % 2 && rank <= 12 ? 0 : 0.5,
      ap: 1,
    })),
    skill('pam_skill_5579', 'Seer of the Sands', 20, { stamina: 300, resource: 150 }),
    skill('pam_skill_5659', 'Prime: Seer of the Sands', 56, { hp: 100 }, 'succession'),
    skill('pam_skill_5660', 'Prime: Savior of the Sands', advanced, { accuracy: 4 }, 'succession'),
  ],
  Nova: [
    skill('ppw_skill_5839', "Quoratum's Aura", training, (rank) => ({ dr: rank % 2 ? 0 : 2, hp: 15 })),
    skill('ppw_skill_5861', "Quoratum's Vigor", 20, { hpRegen: 45 }),
    skill('ppw_skill_5942', 'Prime: Black Morning Star', advanced, { castSpeed: 1 }, 'succession'),
  ],
  Sage: [
    skill('ppm_skill_6231', "Ancients' Wisdom", training, { accuracy: 1, castSpeed: 0.5 }),
    skill('ppm_skill_6252', 'Augmentation', 20, { ap: 20 }),
    skill('ppm_skill_6264', "Prime: Ancients' Wisdom", advanced, (rank) => ({ ap: rank < 4 ? 1 : 2 }), 'succession'),
  ],
  Corsair: [
    skill('pfw_skill_6526', 'Sea Lungs', 56, { underwater: 20 }),
    skill('pfw_skill_6597', 'Sword Song', training, (rank) => ({ ap: rank % 2 || rank > 16 ? 1 : 0, hiddenEva: 2 })),
    skill('pfw_skill_6619', "Prime: Ocean's Embrace", advanced, { hp: 50, ap: 1 }, 'succession'),
  ],
  Drakania: [
    skill('pqw_skill_6934', "Markthanan's Rattle", training, { ap: 1 }),
    skill('pqw_skill_6954', 'Prime: Cinders', advanced, { dr: 2, accuracy: 4 }, 'succession'),
  ],
  Woosa: [
    skill('pmyf_skill_7635', 'Meditation', training, (rank) => ({
      hp: rank % 2 ? 0 : 15,
      ap: rank % 2 || rank > 16 ? 1 : 0,
    })),
    skill('pmyf_skill_7655', 'Peace of Mind', 20, { stamina: 300 }),
    skill('pmyf_skill_7657', 'Prime: Tranquil Mind', advanced, { dr: 1, hpRegen: 30 }, 'succession'),
  ],
  Maegu: [
    skill('pkow_skill_7256', 'Foxspirit: Atonement', training, (rank) => ({
      ap: rank % 2 || rank > 16 ? 1 : 0,
      hiddenEva: rank % 2 ? 0 : 2,
    })),
    skill('pkow_skill_7276', 'Foxpact', 20, { stamina: 300 }),
    skill('pkow_skill_7307', 'Prime: Foxspirit: Phantom', advanced, (rank) => ({ ap: rank < 4 ? 1 : 2 }), 'succession'),
  ],
  Scholar: [
    skill('pnyw_skill_8101', 'Action Reaction', training, (rank) => ({ dr: rank % 2 ? 0 : 2, accuracy: 2 })),
    skill('pnyw_skill_8121', 'F = ma', 20, { ap: 15 }),
  ],
  Dosa: [
    skill('prsa_skill_8687', 'Motion in Stillness', training, (rank) => ({
      stamina: rank % 2 ? 10 : 0,
      ap: rank % 2 ? 0 : 1,
    })),
    skill('prsa_skill_8707', 'Stillness in Motion', 6, { accuracy: 20 }),
    skill('prsa_skill_8740', 'Prime: Motion in Stillness', advanced, { ap: 2 }, 'succession'),
  ],
  Deadeye: [
    skill('pwge_skill_8969', 'The Canary Way', training, (rank) => ({
      hp: rank % 2 ? 0 : 15,
      ap: rank % 2 || rank > 16 ? 2 : 1,
    })),
  ],
  Wukong: [
    skill('pjkd_skill_9600', 'Peaches of Immortality', training, { attackSpeed: 0.5, ap: 1 }),
    skill('pjkd_skill_9580', 'Golden Gaze: Incomplete', 20, { hiddenEva: 28 }),
  ],
  Seraph: [
    skill('pdkl_skill_9748', 'Devout Heart', training, (rank) => ({ hp: 25, hiddenDr: rank % 2 ? 0 : 1 })),
    skill('pdkl_skill_9768', 'Fervor Sanctus', 7, { attackSpeed: 10 }),
  ],
  Agent: [
    skill('pgms_skill_9943', 'Rules of Engagement', training, (rank) => ({ ap: 1, critDmg: rank % 2 ? 0 : 1 })),
    skill(
      'pgms_skill_9980',
      'Prime: Hexround: Overclock',
      [56, 56, 56, 56, 56],
      (rank) => ({ ap: rank < 5 ? 2 : 4, stamina: 20 }),
      'succession',
    ),
  ],
}

export const passiveIcon = (p: Passive) => '/gear/abilities/' + p.key + '.png'
const maxRanks = new Map(
  [...guildPassives, ...commonPassives, ...Object.values(classPassives).flat()].map((p) => [p.key, p.ranks.length]),
)
export const passiveSchema = z
  .record(
    z.string().refine((k) => maxRanks.has(k)),
    z.number().int().min(0).max(20),
  )
  .refine((ranks) => Object.entries(ranks).every(([key, rank]) => rank <= (maxRanks.get(key) ?? -1)))

export function guildRanks(ranks?: Record<string, number>) {
  if (!ranks) return undefined
  const keep = guildPassives.filter((p) => ranks[p.key]).map((p) => [p.key, ranks[p.key]] as const)
  return keep.length ? Object.fromEntries<number>(keep) : undefined
}

export function learnableRanks(b: PassiveBuild, p: Passive) {
  if (p.category === 'succession' && b.spec !== 'Succession') return 0
  return p.ranks.filter((rank) => rank.level <= b.level).length
}
export function learnedRank(b: PassiveBuild, p: Passive) {
  if (p.category === 'succession' && b.spec !== 'Succession') return 0
  // The level gate applies to training. Lowering a level keeps previously
  // learned ranks active, even when their buttons turn red.
  return Math.min(p.ranks.length, b.passives?.[p.key] ?? 0)
}
export function setRanks(b: PassiveBuild, skills: Passive[], rank: number | 'max') {
  const next = { ...b.passives }
  for (const p of skills) {
    const cap = learnableRanks(b, p)
    const current = next[p.key] ?? 0
    // Enable All only visits skills with an available rank. Minus can step
    // down a previously learned skill even above the current training cap.
    const value = rank === 'max'
      ? cap || current
      : Math.min(Math.max(0, Math.floor(rank)), Math.max(current, cap), p.ranks.length)
    if (value) next[p.key] = value
    else delete next[p.key]
  }
  return Object.keys(next).length ? next : undefined
}

export function rankBonuses(p: Passive, rank: number): Stats {
  return add(...p.ranks.slice(0, rank).map((r) => r.reward))
}

// Keep the tooltip labels consistent with the desktop stats panel.
const skillLabels: Partial<Record<Stat, string>> = {
  ap: 'Hidden AP',
  dr: 'Damage Reduction',
  eva: 'Evasion',
  hp: 'Health Points',
  stamina: 'Stamina',
  resource: 'MP/WP/SP',
  mastery: 'All Mastery',
  special: 'All Special Attack Extra Damage',
  crit: 'Critical Hit Chance',
  critLevel: 'Critical Hit Level',
}
export function passiveEffects(reward: Stats) {
  const stats = { ...reward }
  if (stats.hiddenDr) stats.dr = (stats.dr ?? 0) - stats.hiddenDr
  if (stats.hiddenEva) stats.eva = (stats.eva ?? 0) - stats.hiddenEva
  return entries(stats).map(([key, n]) => ({
    label: skillLabels[key] ?? statNames[key],
    value: String(n),
    suffix: key === 'weight' ? 'LT' : key === 'underwater' ? ' sec' : unit(key),
  }))
}

export function describePassive(reward: Stats, separator = ' +') {
  return passiveEffects(reward)
    .map(({ label, value, suffix }) => label + separator + value + suffix)
    .join(' · ')
}

export function passiveBonuses(b: PassiveBuild): Stats {
  if (!b.passives) return {}
  const skills = [...guildPassives, ...commonPassives, ...(classPassives[b.cls] ?? [])]
  return add(...skills.filter((p) => b.passives?.[p.key]).map((p) => rankBonuses(p, learnedRank(b, p))))
}
