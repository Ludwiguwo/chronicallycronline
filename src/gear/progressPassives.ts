import { classPassiveCatalog, type PassiveSkill } from './progressClassPassives';
import type { Effects } from './workspace';

export const masterySource = 'https://www.sa.playblackdesert.com/pt-BR/News/Detail?groupContentNo=6530';
export const guildSource = 'https://www.blackdesertfoundry.com/guilds-guide/';
export const guildSkills = [
  { id: 'battle-roar', label: 'Battle Roar', stat: 'all', values: [1, 2, 3, 4, 5] },
  { id: 'furious-roar', label: 'Furious Roar', stat: 'accuracy', values: [4, 8, 12, 16, 20] },
  { id: 'keen-insight', label: 'Keen Insight', stat: 'evasion', values: [4, 8, 12, 16, 20] },
  { id: 'flame-of-protection', label: 'Flame of Protection', stat: 'dr', values: [1, 2, 3, 4, 5] },
  { id: 'flame-of-life', label: 'Flame of Life', stat: 'hp', values: [20, 40, 60, 80, 100] },
  { id: 'nimble-fingers', label: 'Nimble Fingers', stat: 'gatheringSpeed', values: [1, 2, 3] },
  { id: 'art-of-fishing', label: 'Art of Fishing', stat: 'fishingSpeed', values: [1, 2, 3] },
  { id: 'skilled-rider', label: 'Skilled Rider', stat: 'tradeProtection', values: [10, 25, 50] },
];
export const fameTiers = [
  { points: 50_000, label: 'Daily pay and guild mission recharge increase' },
  { points: 100_000, label: 'Combat EXP +100%', stat: 'combatExp', amount: 100 },
  { points: 200_000, label: 'Life EXP +50%', stat: 'lifeExp', amount: 50 },
  { points: 300_000, label: 'Enhanced State of Nothingness (active)' },
  { points: 400_000, label: 'Enhanced Guru’s Touch (active)' },
  { points: 500_000, label: 'Enhanced Blessing of Fortuna (active)' },
  { points: 600_000, label: 'Item drop rate +20%', stat: 'dropRate', amount: 20 },
  { points: 700_000, label: 'Life mastery +50', stat: 'mastery', amount: 50 },
  { points: 800_000, label: 'Weight limit +100 LT and Glorious Guild Missions', stat: 'weight', amount: 100 },
  { points: 900_000, label: 'Monster AP +8', stat: 'monster', amount: 8 },
] as const;

const commonPassives: PassiveSkill[] = [
  { id: 'infinite-mastery', name: 'Infinite Mastery', ranks: [
    [50, { accuracy: 18, hp: 100 }], [51, { accuracy: 18, hp: 100 }], [52, { accuracy: 18, hp: 100 }],
    [53, { accuracy: 18, hp: 100 }], [54, { accuracy: 18, hp: 100 }], [55, { accuracy: 18, hp: 200 }],
  ] },
  { id: 'skilled-hunter', name: 'Skilled Hunter', ranks: [
    [56, { monster: 3 }], [57, { monster: 3 }], [58, { monster: 3 }], [59, { monster: 3 }], [60, { monster: 3 }],
  ] },
  { id: 'unyielding-might', name: 'Unyielding Might', ranks: [[62, { specialDamage: 1 }]] },
];

export function classPassiveSkills(className: string, succession: boolean) {
  const local = classPassiveCatalog.get(className) ?? [];
  return [...commonPassives, ...local.filter(skill => !skill.succession || succession)];
}

export function classPassiveRankEffects(skill: PassiveSkill, rank: number): Effects {
  const total: Effects = {};
  for (const [, gains] of skill.ranks.slice(0, rank)) {
    for (const [stat, amount] of Object.entries(gains)) {
      if (amount !== undefined) total[stat] = (total[stat] ?? 0) + amount;
    }
  }
  return total;
}

export const passiveSkillLimits = new Map<string, number>();
for (const skill of [...commonPassives, ...Array.from(classPassiveCatalog.values()).flat()]) {
  passiveSkillLimits.set(skill.id, Math.max(passiveSkillLimits.get(skill.id) ?? 0, skill.ranks.length));
}
