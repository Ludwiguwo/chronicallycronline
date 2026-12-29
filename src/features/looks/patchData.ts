import { classNames } from '@/lib/classes'

export type NoteMode = 'General' | 'PvP' | 'PvE'
export type Change = {
  target: string
  title: string
  detail: string
  mode: NoteMode
  values?: [string, string]
  spot?: boolean
}
export type Patch = { id: number; date: string; changes: Change[] }

function change(
  target: string,
  title: string,
  detail: string,
  values?: [string, string],
  mode: NoteMode = 'General',
): Change {
  return { target, title, detail, mode, values }
}
function zone(target: string, title: string, detail: string, values?: [string, string]): Change {
  return { target, title, detail, mode: 'PvE', values, spot: true }
}

// Selected facts transcribed from the dated PC NA/EU updates linked below.
// Keep the original value and unit together. A change to a coefficient alone
// does not imply a net buff or nerf to the whole skill.
const apChanges: [string, number][] = [
  ['Aetherion Castle', 350],
  ['Mirumok Ruins · Dehkia', 350],
  ['Fortunate Golden Pig Cave', 340],
  ['Ash Forest · Dehkia II', 345],
  ['Olun’s Valley · Dehkia II', 340],
  ['Darkseekers’ Retreat', 340],
  ['Golden Pig Cave', 345],
  ['Tungrad Ruins', 330],
  ['Cadry Ruins · Dehkia', 330],
  ['Dokkebi Forest', 335],
  ['Tunkuta · Dehkia', 310],
  ['Crescent Shrine · Dehkia', 325],
  ['City of the Dead', 320],
  ['Ash Forest · Dehkia', 325],
  ['Yzrahid Highlands', 310],
  ['Cyclops Land · Dehkia', 310],
  ['Olun’s Valley · Dehkia', 325],
  ['Quint Hill · Elvia', 320],
  ['Thornwood Forest · Dehkia', 310],
  ['Hystria Ruins · Dehkia', 300],
  ['Hexe Sanctuary · Elvia', 300],
  ['Pila Ku Jail · Dehkia', 300],
  ['Ash Forest', 300],
  ['Olun’s Valley', 290],
  ['Aakman Temple · Dehkia', 300],
  ['Sycraia Ruins Upper Zone', 300],
  ['Crypt of Resting Thoughts', 300],
  ['Roud Sulfur Mine · Dehkia', 300],
]

export const patches: Patch[] = [
  {
    id: 11022,
    date: '2026-12-24',
    changes: [
      change(
        'Valkyrie',
        'Black Spirit: Sanctitas de Enslar',
        'The tooltip now identifies Down Attack. The effect already applied.',
      ),
      change(
        'Archer',
        'Luthraghon’s Call',
        'Canceling the charge into Meteor Dive no longer lets you bypass the cooldown for a full charge.',
      ),
      change(
        'Agent',
        'Death’s Shadow',
        'Fixed the missing invincibility during Super Armor when the skill was on cooldown.',
        undefined,
        'PvE',
      ),
      change('Agent', 'March of the Dead', 'You can now lock this skill.'),
      change(
        'Agent',
        'Last Words & Bulletstorm',
        'Black Spirit and Black Spirit: Absolute versions no longer build the Black Spirit combat gauge.',
      ),
      change('Agent', 'Death’s Wake', 'Clarified that per-hit HP recovery also covers the last hit.'),
      change('Agent', 'Grim Reaper’s Judgment & Death’s Clutches', 'Trial characters can now learn both skills.'),
      zone(
        'Event Horizon',
        'Wormhole summons',
        'Despair-Consumed Edanas now wait near a wormhole instead of disappearing before combat.',
      ),
      zone('Aresion Temple', 'Weather effects', 'Restored missing effects in parts of the temple.'),
      zone('Jade Starlight Forest', 'Map level', 'The world map now reflects the adjusted monster level.', [
        '61',
        '68',
      ]),
      zone('Gyfin Rhasia Temple · Underground', 'Map level', 'The world map now reflects the adjusted monster level.', [
        '62',
        '66',
      ]),
      zone('Honglim Base', 'Map level', 'The world map now reflects the adjusted monster level.', ['61', '62']),
    ],
  },
  {
    id: 10989,
    date: '2026-12-17',
    changes: [
      change(
        'Agent',
        'Awakening · Wraith Scythe',
        'Awakening uses 70% awakening weapon AP and 30% main weapon AP. Succession uses the reverse split.',
      ),
      change(
        'Agent',
        'Black Spirit: Prime: Bulletstorm II–IV',
        'Fixed missing weapon AP on these ranks and on Sin, Penance and Nantusa.',
      ),
      zone(
        'Magaia Temple',
        'Loot table',
        'No longer in the highest tier. Recorded Sinners and Aetos have a 20% higher drop rate for Silent Fragment of Origin.',
      ),
      zone(
        'Aresion Temple',
        'Loot table',
        'No longer in the highest tier. Base Curved Blade, Tempered Spear, Steadfast Arrow and Herald of Flame gained 8% HAN Origin Shard drop rate.',
      ),
      zone('Scales of Judgment', 'Zone category', 'Removed from the highest tier and received adjusted drop rates.'),
      zone(
        'Honglim Base',
        'Recommended AP',
        'Now 305 recommended AP with a 1,080 AP limit. Monster DP increased about 19%.',
      ),
      zone('Gyfin Rhasia Temple · Underground', 'Recommended AP', 'Now 360 recommended AP with a 1,595 AP limit.'),
      zone(
        'Orzekea',
        'Recommended AP',
        'Now 370 recommended AP with a 1,680 AP limit. Standard Atoraxxion Weapons gained about 19% AP and 6% DP.',
      ),
      zone(
        'Jade Starlight Forest',
        'Recommended AP',
        'Now 380 recommended AP with a 1,760 AP limit. Allan Serbin’s Landscape applies here.',
      ),
      ...apChanges.map(([name, ap]) =>
        zone(name, 'Recommended AP', 'Recommendation increased by 10 AP.', [String(ap), String(ap + 10)]),
      ),
    ],
  },
  {
    id: 10931,
    date: '2026-12-10',
    changes: [
      change(
        'Shai',
        'Do it Better!',
        'Fixed the missing All AP buff when moving forward into the skill after We’re Gonna Win!',
      ),
      change('Sage', 'Core: Upsurge', 'The Down Attack damage buff now applies after a Chain Lightning combo.'),
      change('Scholar', 'Infinite Power', 'Fixed effects persisting after crowd control interrupted the skill.'),
    ],
  },
  {
    id: 10869,
    date: '2026-11-26',
    changes: [
      change(
        'Woosa',
        'Prime: Quiet Waters & Prime: Cloudrise',
        'Corrected storm clouds spawning on top of each other.',
      ),
      change('Deadeye', 'Final Draw', 'The first attack now applies Knockdown reliably on hit.'),
      zone(
        'Pit of the Undying',
        'Difficulty ceiling',
        'Five new difficulty levels and revised rewards for the weekly arena.',
        ['PEN (V)', 'DEC (X)'],
      ),
    ],
  },
  {
    id: 10844,
    date: '2026-11-19',
    changes: [
      change(
        'Sage',
        'Illusion Expansion',
        'A stronger All AP buff can now replace the active buff from either the base skill or Prime.',
      ),
      change('Maegu', 'Foxflare Fling', 'Restored Stiffness on successful hits.'),
    ],
  },
  {
    id: 10812,
    date: '2026-11-12',
    changes: [
      change(
        'All classes',
        'Godslayer: Force Palm',
        'Each hit fills 50% of Boss Suppress during eligible Inner Edania boss patterns.',
        undefined,
        'PvE',
      ),
      change(
        'Warrior',
        'Prime: Forward Slash III',
        'Consecutive attacks after learning Ultimate: Forward Slash no longer alternate with rank II damage.',
      ),
      change('Ranger', 'Flow: Air Explosion Shot', 'Reduced unwanted falls when following Flow: Call from Sky.'),
      change(
        'Maehwa',
        'Prime: Decapitation',
        'Fixed unintended Red: Blooming activation with Tiger Blade drawn in Succession.',
      ),
      change('Witch', 'Venia Riding Attire', 'Restored the outfit’s idle animation.'),
      change(
        'Woosa',
        'Bloomburst',
        'Fixed the attack animation cutting off early. Several Awakening summons also received visual fixes.',
      ),
      change('Corsair', 'Heart-catcher Patraca', 'Fixed occasional failure to rotate when used through a Quick Slot.'),
      change('Nova', 'Icy Fog & Break Orbit', 'Left and right movement now cover the same distance.'),
      change('Wukong', 'Gourd bottle', 'Switching characters once again resets the amount recharged.'),
      ...Object.entries({
        Sorceress: 'Nightmare & Flow: Requiem',
        Ninja: 'Ninjutsu: Block Jump & Flow: Block Jump',
        Kunoichi: 'Ninjutsu: Block Jump, Flow: Block Jump & Hidden Dagger Jutsu',
        'Dark Knight': 'Nocturne & Prime: Nocturne',
        Striker: 'Echo Spirit',
        Hashashin: 'Arid Assault & Succession: Arid Assault',
        Maegu: 'Prime: Lurking Claws',
        Wukong: 'Behind You!',
      }).map(([name, skill]) => change(name, skill, 'Reduced errors in positioning behind targets on uneven ground.')),
    ],
  },
  {
    id: 10753,
    date: '2026-10-29',
    changes: [
      change(
        'All classes',
        'Arena of Solare',
        'Fixed a pre-match loss of all MP, SP or WP for characters with high maximum resources.',
        undefined,
        'PvP',
      ),
    ],
  },
  {
    id: 10726,
    date: '2026-10-22',
    changes: [
      change(
        'All classes',
        'Minimum AP ratio',
        'A higher AP floor now applies against opponents whose defensive stats drive effective AP below this threshold.',
        ['5%', '7%'],
        'PvP',
      ),
      change('Tamer', 'Tamer’s Legacy IV & V', 'Corrected the swapped level requirements.'),
      change('Lahn', 'Prime: Crescent Barrage', 'Improved the animation on uneven ground.'),
      change('Guardian', 'Black Blood Circle', 'Fixed the shield remaining on the back when following Mountain Slam.'),
      change('Sage', 'Prime: Rift Storm', 'Smoother transition into Rift Chain from the first hit.'),
      change('Corsair', 'Core: Cap’n’s Orders: Open Fire!', 'The anchor now appears during the skill.'),
    ],
  },
  {
    id: 10699,
    date: '2026-10-15',
    changes: [
      change('Ninja', 'Sura Katana Training', 'Restored the missing skill icon.'),
      change('Striker', 'Hell Break', 'Marni’s Combat Analyzer now identifies the grapple correctly.'),
      change('Guardian', 'Chokeslam', 'Marni’s Combat Analyzer now identifies the grapple correctly.'),
      change('Deadeye', 'From Canary with Love', 'Reduced interrupted landing movement on enemy collisions.'),
      change('Agent', 'Blink', 'Other effect opacity settings no longer change the destination marker.'),
    ],
  },
  {
    id: 10514,
    date: '2026-08-27',
    changes: [
      change(
        'Wukong',
        'Strike ’Em!',
        'Added an Abyssal skill with brief invincibility and a shadow attack. Unlock through the Magnus quest line.',
      ),
      change('Wukong', 'Fighting Buddha', 'All AP bonus adjusted.', ['+30', '+22']),
      change('Seraph', 'Feinting Cleave', 'Added a new Abyssal skill.'),
    ],
  },
  {
    id: 10239,
    date: '2026-07-02',
    changes: [
      change('Musa', 'Prime: Cyclone Slash', 'Damage when used during cooldown increased by 36%.', undefined, 'PvE'),
      change('Musa', 'Prime: Cyclone Slash', 'Damage when used during cooldown decreased by 42%.', undefined, 'PvP'),
      change('Musa', 'Storm Slash', 'Shorter cooldown for gaining Serene Mind.', ['15 s', '10 s']),
      change('Musa', 'Prime: Blind Slash', 'Reduced cooldown.', ['8 s', '6 s']),
      change(
        'Musa',
        'Prime: Carver',
        'Air Attack replaced Speed Attack. Damage on cooldown fell by about 44.4%.',
        undefined,
        'PvE',
      ),
    ],
  },
  {
    id: 9706,
    date: '2026-02-12',
    changes: [
      change('Warrior', 'Prime: Counter', 'Succession All AP bonus.', ['+28', '+32']),
      change(
        'Ranger',
        'Prime: Spirit’s Blessing',
        'One extra Ranged AP per rank, up to 5. Several PvP ratios changed to compensate.',
      ),
      change(
        'Ranger',
        'Prime: Razor Wind',
        'Maximum rank damage ratio after the Ranged AP change.',
        ['34.13%', '33.48%'],
        'PvP',
      ),
      change(
        'Berserker',
        'Frenzied Destroyer',
        'Increased the Melee AP buff on the Absolute and Prime versions, Axe of Destruction and Blasting.',
        ['+28', '+32'],
      ),
      change('Tamer', 'Celestial Slam', 'Added Forward Guard. Stiffness on hit one now works only against monsters.'),
      change(
        'Valkyrie',
        'Breath of Elion',
        'Succession now grants the same ally movement speed, critical hit rate and Super Armor as the lancia.',
      ),
      ...['Wizard', 'Witch'].map((name) => change(name, 'Magic Power Boost', 'Magic AP bonus.', ['+20', '+24'])),
      change('Wizard', 'Flame Knot', 'Awakening attack damage at maximum rank.', ['1,611% ×2', '1,649% ×2'], 'PvE'),
      change('Wizard', 'Flame Knot', 'Maximum rank damage ratio.', ['100%', '97.69%'], 'PvP'),
      change(
        'Dark Knight',
        'Kamasylvia Slash',
        'Knockdown is now restricted to hits against monsters. Applies from rank I through Absolute.',
        undefined,
        'PvP',
      ),
      change(
        'Striker',
        'Prime: Crimson Fang IV',
        'All AP buff increased. This also applies to Prime: Knee Hammer III and Prime: Unleashing Potential.',
        ['+28', '+32'],
      ),
      change('Mystic', 'Dragonize & Spiral Torpedo III', 'Awakening All AP buff.', ['+28', '+32']),
      change(
        'Mystic',
        'Tidal Burst',
        'Maximum rank damage ratio after the All AP adjustment.',
        ['28.15%', '27.72%'],
        'PvP',
      ),
      change('Lahn', 'Prime: Blooming Aroma III–IV', 'Succession All AP buff.', ['+1', '+2']),
      change('Shai', 'Kwik-Two & Hop-Three', 'Both skills gained Down Attack.'),
      change('Shai', 'Outta My Way!', 'All AP buff with three Florin’s Leaves.', ['+30', '+32']),
      change('Guardian', 'Prime: Frostbitten Axe V', 'Succession All AP buff.', ['+2', '+4']),
      change(
        'Corsair',
        'Absolute: Riding Waves',
        'Now starts with invincibility before switching to Super Armor. Includes the Awakening version.',
      ),
      change('Nova', 'Prime: Frozen Darkness & Succession: Rime Ice', 'All AP buff.', ['+28', '+32']),
      change(
        'Sage',
        'Illusion Expansion & Prime: Spatial Fissure',
        'All AP buff. Several attack damage values rose to compensate.',
        ['+20', '+15'],
      ),
      change('Drakania', 'Prime: Brimbolt Strike', 'Reduced cooldown at maximum rank.', ['12 s', '10 s']),
      change('Drakania', 'Prime: Omnislash', 'Added Forward Guard during the skill.'),
      change('Maegu', 'Foxflare Stroke', 'Awakening All AP buff. Several damage values rose to compensate.', [
        '+20',
        '+18',
      ]),
      change('Dosa', 'Elements: Generate', 'Awakening All AP buff.', ['+20', '+22']),
      change(
        'Dosa',
        'Elements: Generate',
        'Maximum rank damage ratio after the buff change.',
        ['79.31%', '78.70%'],
        'PvP',
      ),
      change('Scholar', 'F = ma', 'Melee AP buff. Other damage adjustments aimed to keep PvE damage stable.', [
        '+20',
        '+15',
      ]),
      change('Deadeye', 'The Canary Way XVIII & XX', 'All AP buff.', ['+1', '+2']),
      change('Seraph', 'Impelling Thrust & Sacra: Impelling Thrust', 'Higher stamina cost.', ['75', '200']),
    ],
  },
]

export const officialUpdates = 'https://www.naeu.playblackdesert.com/en-US/News/Notice?boardType=2'
export const noticeLink = (id: number) =>
  'https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=' + id + '&countryType=en-US'
export const spotNames = [
  ...new Set(patches.flatMap((p) => p.changes.filter((x) => x.spot).map((x) => x.target))),
].sort()
export const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
export const patchNames = (spots: boolean) => (spots ? spotNames : [...classNames].sort())
export function filterPatches({
  spots,
  target,
  mode,
  query,
  valuesOnly,
  update,
}: {
  spots: boolean
  target: string
  mode: string
  query: string
  valuesOnly: boolean
  update?: string
}) {
  const words = query.trim().toLowerCase().replaceAll("'", '’').split(/\s+/)
  return patches
    .filter((p) => !update || p.date === update)
    .map((p) => ({
      ...p,
      changes: p.changes.filter((c) => {
        if (
          !!c.spot !== spots ||
          (target && c.target !== target && c.target !== 'All classes') ||
          (mode && mode !== c.mode) ||
          (valuesOnly && !c.values)
        )
          return false
        const haystack = [p.date, c.title, c.detail, c.target, c.mode, ...(c.values ?? [])].join(' ').toLowerCase()
        return words.every((w) => haystack.includes(w))
      }),
    }))
    .filter((p) => p.changes.length)
}

export function latestClassChange(name: string) {
  if (!classNames.includes(name)) return
  for (const patch of patches) {
    const change = patch.changes.find((c) => !c.spot && c.target === name)
    if (change) return { id: patch.id, date: patch.date, change }
  }
}

export function patchQuery(params: URLSearchParams, spots: boolean) {
  const combat = params.get('mode')
  const mode = !spots && (combat === 'PvE' || combat === 'PvP') ? combat : ''
  const query = (params.get('q') ?? '').slice(0, 160)
  const valuesOnly = params.get('values') === '1'
  const update = patches.find((p) => p.date === params.get('update'))?.date ?? ''
  return { query, mode, valuesOnly, update }
}

export function patchParams(filters: ReturnType<typeof patchQuery>) {
  const params = new URLSearchParams()
  if (filters.query) params.set('q', filters.query)
  if (filters.mode) params.set('mode', filters.mode)
  if (filters.valuesOnly) params.set('values', '1')
  if (filters.update) params.set('update', filters.update)
  return params
}
