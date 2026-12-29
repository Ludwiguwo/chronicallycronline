/** Class IDs and portraits from Pearl Abyss, PC NA/EU Class Introduction. */
export const classes: Record<string, number> = {
  Warrior: 0,
  Ranger: 4,
  Sorceress: 8,
  Berserker: 12,
  Tamer: 16,
  Musa: 20,
  Maehwa: 21,
  Valkyrie: 24,
  Kunoichi: 25,
  Ninja: 26,
  Wizard: 28,
  Witch: 31,
  Striker: 19,
  Mystic: 23,
  Lahn: 11,
  Archer: 29,
  'Dark Knight': 27,
  Shai: 17,
  Guardian: 5,
  Hashashin: 1,
  Nova: 9,
  Sage: 2,
  Corsair: 10,
  Drakania: 7,
  Woosa: 30,
  Maegu: 15,
  Scholar: 6,
  Dosa: 33,
  Deadeye: 34,
  Wukong: 3,
  Seraph: 32,
  Agent: 35,
}
export const classNames = Object.keys(classes)
export function classImage(name: string) {
  const match = classNames.find((key) => key.toLowerCase() === name.toLowerCase())
  return match ? '/images/classes/' + classes[match] + '.webp' : '/crest.svg'
}
