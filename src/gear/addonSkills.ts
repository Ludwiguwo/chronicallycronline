import facts from './addonSkillFacts.json';
import type { Build } from './model';

export type AddonSpecialization = 'Succession' | 'Awakening' | 'Default';
type Group = 'Main' | 'Awakening' | 'Default';

export type AddonSkillContext = { className: string; specialization: AddonSpecialization };
export type AddonSkillRef = AddonSkillContext & { group: Group };
type SkillFact = readonly [name: string, tier: number];
type SkillGroups = Partial<Record<Group, readonly SkillFact[]>>;
type SkillClass = Partial<Record<AddonSpecialization, readonly SkillFact[] | SkillGroups>>;
type AddonSkillGroup = { group: Group; skills: readonly SkillFact[] };

const catalog = facts as unknown as Record<string, SkillClass>;
export const addonSkillClasses = Object.keys(catalog).sort();
export const addonSkillSource = 'https://garmoth.com/character/default/';

export function addonSkillSpecOptions(className: string): AddonSpecialization[] {
  const specializations = catalog[className];
  if (!specializations) return [];
  return specializations.Default ? ['Default'] : ['Succession', 'Awakening'];
}

export function addonSkillContext(build: Pick<Build, 'className' | 'character'>): AddonSkillContext {
  const className = build.className ?? 'Warrior';
  const options = addonSkillSpecOptions(className);
  return {
    className,
    specialization: options[0] === 'Default' ? 'Default' : build.character?.spec === 'awakening' ? 'Awakening' : 'Succession',
  };
}

function isSkillList(value: readonly SkillFact[] | SkillGroups): value is readonly SkillFact[] {
  return Array.isArray(value);
}

export function addonSkillGroups({ className, specialization }: AddonSkillContext): AddonSkillGroup[] {
  const entries = catalog[className]?.[specialization];
  if (!entries) return [];
  if (isSkillList(entries)) return [{ group: specialization === 'Default' ? 'Default' : 'Main', skills: entries }];
  return (['Main', 'Awakening', 'Default'] as const).flatMap(group => {
    const skills = entries[group];
    return skills ? [{ group, skills }] : [];
  });
}

export function addonSkillTier(reference: AddonSkillRef, name: string): number | undefined {
  return addonSkillGroups(reference).find(group => group.group === reference.group)?.skills.find(skill => skill[0] === name)?.[1];
}

export function activeAddonSkill(context: AddonSkillContext, reference?: AddonSkillRef): boolean {
  return !reference || (reference.className === context.className && reference.specialization === context.specialization);
}
