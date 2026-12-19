import { eventDetail, expiresAt } from '../../shared/events';
import { reviewed, boundary } from '../events/catalog';
import { cakeEnd, gift, holidaySource, holidayStart, type Period } from './schedule';

const foundry = (slug: string) => 'https://www.blackdesertfoundry.com/' + slug + '/';
const quest = (id: string) => 'https://bdocodex.com/us/quest/' + id + '/';
const atlas = 'https://bdoatlas.com/trackers/checklist/';
const resets = 'https://senseos.gg/guides/black-desert/bdo-maintenance-and-resets/';
const tokens = foundry('world-bosses-loml-guide');
export const morningLightPatch = 'https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=19666';
const shrine = 'https://senseos.gg/guides/black-desert/bdo-black-shrine/';
const training = foundry('dreamy-horses-tier-10');
const racing = foundry('horse-racing-guide');
const sailing = 'https://bdoguide.com/en/sailing/sailing-quests/';
const potions = foundry('infinite-potions-guide');
const decemberPatch = 'https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962';
type Activity = {
  id: string;
  period: Period | 'once';
  label: string;
  hint: string;
  source?: string;
  icon?: string;
  boss?: string;
  spot?: string;
  details?: string[];
  detailsTitle?: string;
  target?: number;
  sunday?: boolean;
  offsetMinutes?: number;
  event?: { start: number; end: number; deadline: string; deadlineLabel?: string };
};

function daily(id: string, label: string, hint: string, source?: string, icon?: string, extra?: Partial<Activity>): Activity {
  return { id, label, hint, source, icon, period: 'daily', ...extra };
}

function weekly(id: string, label: string, hint: string, source?: string, icon?: string, extra?: Partial<Activity>): Activity {
  return { id, label, hint, source, icon, period: 'weekly', ...extra };
}

export const personal = [
  daily('login', 'Collect login rewards', 'Attendance rewards', resets, 'tools/event-kit'),
  daily('challenges', 'Claim daily challenges', 'Check Challenges (Y)', undefined, 'tools/cron-stone'),
  daily('imperial', 'Imperial delivery', 'Plan cooking or alchemy boxes', undefined, 'tools/9609'),
  daily('workers', 'Feed workers', 'Personal reminder', undefined, 'tools/9213'),
  weekly('guild', 'Guild missions', 'Personal reminder', undefined, 'tools/40228'),
];
export const garmothReminder = weekly('garmoth', 'Garmoth rewards', 'Personal reminder', undefined, undefined, { boss: 'Garmoth' });
const world = [
  weekly('garmoth', 'Garmoth', 'Collect a Roaring Reward Bundle', 'https://senseos.gg/guides/black-desert/bdo-world-bosses/',
    undefined, { boss: 'Garmoth', target: 3 }),
  weekly('rawr', "Obtain Rawr-Rawr's Loot", 'Narcion weekly quest / reset hour assumed',
    'https://garmoth.com/guides/post/rawr-rawr-world-boss', undefined, { boss: 'Rawr-Rawr' }),
  weekly('embers', 'Embers of the Primordial x1', 'Trade 1 Morning Light Boss Token / reset assumed', tokens, 'tools/16242', { target: 4 }),
  weekly('crystals', 'Primordial Crystal x8', 'Trade 1 Morning Light Boss Token / reset assumed', morningLightPatch, 'tools/16242', { target: 8 }),
  weekly('edana', 'Throne of Edana', 'PvE quest / one eligible castle across Inner and Outer Edania',
    foundry('edania-weekly-bosses-guide'), 'calendar/821343'),
  weekly('donghae', 'Donghae', 'Black Shrine / solo, 300+ AP. Count clears that spend attempts.', shrine, 'calendar/719899',
    { target: 5, sunday: true }),
  weekly('hwanghae', 'Hwanghae', 'Black Shrine / party of five. Count clears that spend attempts.', shrine, 'calendar/12094',
    { target: 5, sunday: true }),
];

// Share reviewed deadlines with Events. The server date of a maintenance
// boundary is known, but its hour is provisional. Use normal winter hours.
function promotion(id: string, notice: number, period: Activity['period'], label: string, hint: string,
  extra?: Partial<Activity>): Activity {
  const item = reviewed.find(e => e.id === notice)!;
  const hour = 3_600_000;
  return {
    id, period, label, hint, source: eventDetail(notice), icon: item.art ? 'events/' + notice : 'tools/event-kit',
    event: {
      start: item.start + (item.afterMaintenance ? 13 * hour : 0),
      end: item.beforeMaintenance ? item.end + 9 * hour : expiresAt(item),
      deadline: boundary(item.end, item.beforeMaintenance) + (item.beforeMaintenance ? ' (estimated)' : ''),
    },
    ...extra,
  };
}

const classFive = {
  start: Date.parse('2026-12-17T13:00Z'), // Estimated end of NA/EU maintenance
  end: Date.parse('2027-07-01T00:00Z'),
  deadlineLabel: 'Accept by',
  deadline: '30 Jun 2027, 23:59 UTC',
};

const events = [
  weekly('cake', "Someone's Letter with the Cake", 'Velia / interact with the cake after defeating Holiday Gift Box', holidaySource,
    undefined, {
      boss: gift, event: { start: holidayStart, end: cakeEnd, deadline: '30 Dec 2026, 23:59 UTC' },
      detailsTitle: 'Finish the weekly quest',
      details: ['Type "Have a cozy winter!" in General chat, then interact with the cake again for 5 Winter Night\'s Blessing Boxes.'],
    }),
  promotion('grim-daily', 10982, 'daily', "Grim Reaper's Trial / daily quest",
    'Challenges (Y) / choose 1 trial / 250 seals', {
      event: {
        start: Date.parse('2026-12-18T00:00Z'), end: Date.parse('2027-01-14T00:00Z'),
        deadlineLabel: 'Claim by', deadline: '13 Jan 2027, 23:59 UTC',
      },
      detailsTitle: 'Choose 1 of 8 trials',
      details: [
        'Right-click the trial item. You may receive the seals immediately.',
        'Defeat 500 monsters, catch 3 yellow-grade fish, tame 2 wild horses or barter 10 times.',
        "Gather 100 Fairy's Breath, hunt for 20 Fire Horns, cook for 100 Witch's Delicacies or make 100 Mysterious Catalysts through alchemy.",
      ],
    }),
  promotion('dec26', 10862, 'daily', 'December attendance rewards', 'Log in for December daily rewards'),
  promotion('twitch', 10985, 'daily', 'Agent Awakening Twitch Drops', 'Linked Twitch account / watch 1 hour, claim the daily drop', { offsetMinutes: 720 }),
  promotion('welcome-new', 10979, 'daily', 'New adventurer login', "Lv. 7+ / Black Spirit's Safe (B)"),
  promotion('welcome-return', 10979, 'daily', 'Returning adventurer login', "Lv. 7+ / Black Spirit's Safe (B)"),
  promotion('special-pass', 10928, 'daily', 'Daily Special rewards', 'Log in / extra track with Daily Special Pass'),
  // Round two has a maintenance boundary, separate from Thursday quests.
  { ...promotion('rbf', 10929, 'once', 'Red Battlefield / round 2', 'RBF / complete the Black Spirit quests in order'),
    event: { start: holidayStart, end: Date.parse('2026-12-24T09:00Z'), deadline: '24 Dec maintenance (estimated)' } },
  promotion('agent', 10983, 'once', 'Agent Awakening furniture', 'Complete the Awakening questline and claim in Challenges (Y)'),
  promotion('grim', 10982, 'once', "Grim Reaper's Trial / seal exchange", 'Personal goal / trade seals in Manage Currency'),
  promotion('join', 10980, 'once', 'Join Guild, Get Gift', 'New or returning / join a guild, log in on two days and check your Safe', {
    detailsTitle: 'Daily Cron Stone claim',
    details: [
      'After activating the 7-day Blessing of Cron Stones, log back in. Claim 300 Cron Stones in Challenges (Y) each login day while the buff lasts.',
    ],
  }),
  promotion('twilight', 10984, 'once', 'Twilight of the End', '395+ displayed AP without Blessing of the Morning'),
  weekly('olvia-5-board', 'Olvia Academy / Bulletin board', 'Class 5 students / complete up to three assignments. Unfinished quests take up slots next week.',
    foundry('olvia-academy-guide'), 'tools/40228', {
      event: classFive, target: 3, detailsTitle: 'Assignments and rewards',
      details: [
        'Enable Recurring in Quests (O). Check the board outside the main hall for Combat, Life Skill or Visit assignments.',
        'One unfinished assignment leaves room for two new ones. Count each completion once this week.',
        'Earn Olvia Academy Coins before graduation. Cliff offers a separate weekly quest.',
      ],
    }),
  weekly('olvia-5-brawl', "Bumblin' Buccaneers Brawl", 'Olvia Academy Class 5 / visit Cliff after completing [Combat Course] A Faint Presence.',
    decemberPatch, 'tools/715001', {
      event: classFive, spot: 'bumblin-buccaneers', detailsTitle: 'Eligibility and rewards',
      details: [
        'Some active Combat Course quests hide this weekly. Defeat the pirates and turn it in before graduation.',
        'Earn Olvia Academy Coins, Abyssal Echo and Combat EXP. Use the Echo at the Academy Colosseum.',
      ],
    }),
];

const liana = 'https://grumpygreen.cricket/liana/';
const life = [
  daily('fame', 'Family Fame payout', "Collect daily silver from Black Spirit's Safe", foundry('family-fame-guide'), 'tools/24838'),
  daily('vinegar', 'Cooking / Striving Towards Imperial Delivery', 'Liana / one daily by rank, Vinegar to Guru boxes', liana, 'tools/3719', {
    details: [
      'Below Professional 1 / make 100 Vinegar.',
      'Professional or Artisan / make 100 of the assigned dish. Pickled Vegetables, Grilled Bird Meat or Beer.',
      "Master / earn 27,500,000 silver delivering Master's Cooking Boxes.",
      "Guru / earn 40,000,000 silver delivering Guru's Cooking Boxes.",
    ],
  }),
  daily('reagent', 'Alchemy / Striving Towards Imperial Delivery', 'Liana / make 100 of one assigned reagent, blood or oil', liana, 'tools/40228', {
    details: [
      'Below Professional 1 / Clear Liquid Reagent or Pure Powder Reagent.',
      "Professional or Artisan / Legendary Beast's Blood, Tyrant's Blood, Clown's Blood, Sinner's Blood or Wise Man's Blood.",
      'Master or Guru / Oil of Regeneration, Oil of Storms, Oil of Fortitude, Oil of Corruption or Oil of Tranquility.',
    ],
  }),
  daily('gather', 'Researching Mystical Gathering', "Liana / collect 1-5 Fairy's Breath for Ludowig by rank", quest('9039/31'), 'tools/589'),
  daily('hunt', 'Hunting / Wild Kamasylvia', 'Liana / hunt 10 Feather Wolves below Master 1 or 30 at Master 1+', liana, 'tools/16017'),
  weekly('rod', 'A Special Fishing Rod', 'Gerold / after Helping Pilava Island, catch four fish species', quest('4532/1'), 'tools/760943'),
  daily('fern', 'No Worries for the Prepared', 'Catch a wild horse for Wapra or Liana / Royal Fern Root', training, 'tools/52906'),
  weekly('tame', 'Fly Like the Wind / Horse Taming', 'Catch a wild horse for Wapra or Liana / one shared quest', training, 'tools/52906'),
  weekly('wings', 'I, Too, Wish for Wings', 'Lv. 49+ / manufacture Wings of Ascension for Variel', training, 'tools/52906'),
  weekly('feather', 'Mythical Feather support', "Wapra or Liana / Krogdalo's Origin Stone or Carrot Confit", training, 'tools/52906'),
  weekly('rider', 'Rider of Honor I-III', 'Jetina / 20 Old Moon Grand Prix Coins per quest, in order', racing, 'tools/52906', { target: 3 }),
  weekly('prix', 'Grand Prix, Become the Best', 'Jetina / 10 Old Moon Grand Prix Coins', racing, 'tools/52906'),
  daily('barter', 'Barter refresh points', 'Spend Family refresh points before reset', foundry('bartering-guide'), 'tools/760943', { offsetMinutes: 360 }),
  daily('hamper', 'Hampering Monsters in the Sea', "Oquilla's Eye / defeat 2 Black Rust and 2 Nineshark for Haeran", quest('3726/1'), 'tools/760943'),
  weekly('chowder', 'How to Recover Sailors', 'Velia / give Proix 20 Chowder', quest('3704/13'), 'tools/3719'),
  daily('stalker', 'Win-Win Strategy', "Oquilla's Eye / defeat 1 Ocean Stalker", sailing, 'tools/760943'),
  daily('hek', 'You Must Look Out for Yourself', "Oquilla's Eye / defeat 1 Hekaru", sailing, 'tools/760943'),
  daily('iliya', 'Lively Iliya Island', 'Complete sea barters and return to the villager', sailing, 'tools/760943'),
  weekly('coral', 'For the Young Otter Merchants', 'Kario / 50 Coral Pieces and 5 Rainbow Coral', sailing, 'tools/760943'),
  weekly('trade', 'Iliya Island, the Center of Barter', 'Complete 100 barters and return to Priko', sailing, 'tools/760943'),
  weekly('young', 'Report on Increasing Numbers', "Oquilla's Eye / defeat 20 young sea monsters", sailing, 'tools/760943'),
  ...['Candidum', 'Nineshark', 'Black Rust'].flatMap(name => {
    const id = name.toLowerCase().replace(' ', '-');
    const hint = "Oquilla's Eye / defeat 1 adult for Ravikel";
    return [
      daily(id, name + ' Hunter', hint + ' instead of Young Sea Monster Hunter', sailing, 'tools/760943'),
      weekly(id + '-weekly', name + ' Hunter / weekly', hint, sailing, 'tools/760943'),
    ];
  }),
];

// Each tier is a minimum qualifying For the Throne quest. Multiple zone
// quests can be eligible from the same castle, independently of boss loot.
const edania = [
  ['aetherion', 'Purify Aetherion', '1,500', 'Aetherion', 'aetherion-castle'],
  ['nymphamare', 'Purify Nymphamare', '800', 'Aetherion', 'nymphamare-castle'],
  ['orbita', 'Purify Orbita', '1,000', 'Nymphamare', 'orbita-castle'],
  ['tenebraum', 'Purify Tenebraum', '1,500', 'Orbita', 'tenebraum-castle'],
  ['zephyros', 'Purify Zephyros', '1,500', 'Tenebraum', 'zephyrus-castle'],
  ['aphrodon', 'Offering at Aphrodon', '2,000', 'Zephyros', 'aphrodon-temple'],
  ['hermesia', 'Tribute at Hermesia', '1,800', 'Aphrodon', 'hermesia-inner-castle'],
  ['magaia', 'Confession at Magaia', '2,000', 'Hermesia', 'magaia-temple'],
  ['aresion', 'War in Aresion', '1,800', 'Magaia', 'aresion-temple'],
  ['voidekaia', 'Distortion in Voidekaia', '900', 'Aresion', 'event-horizon'],
].map(([id, name, kills, tier, spot]) => {
  const area = name.startsWith('Purify') ? 'Outer' : 'Inner';
  const zone = id === 'voidekaia' ? 'Event Horizon' : 'the zone';
  return weekly(id, name, area + ' Edania / defeat ' + kills + ' monsters in ' + zone +
    '. Requires For the Throne at ' + tier + (tier === 'Aresion' ? '.' : ' or higher.'),
    'https://bdodb.wiki/quests/weekly-' + name.toLowerCase().replaceAll(' ', '-'), 'calendar/821343', { spot });
});

export const originId = 'origin-chain';
const origin = weekly(originId, 'HYPERBOOST / Silent Crystal of Origin',
  "Finish Emma Bartali's Journal and claim Cliff's Distorted Black Stone of Origin quest. Defeat 2,000 monsters per step.",
  decemberPatch, 'tools/719898', {
    detailsTitle: 'Rewards and unlocks',
    details: [
      'Cliff gives two Distorted Black Stones of Origin. Each guarantees Slumbering Origin II to III or heats into 1,000 Cron Stones.',
      'Complete I through IV in order. The next step unlocks Thursday at 00:00 UTC after completion.',
      'Silent Crystals protect III to IV against a downgrade on failure. Success still depends on the enhancement chance.',
    ],
  });

const battlefield = foundry('red-battlefield-guide');
const combat = [
  weekly('defies-end', 'One Who Defies the End', 'Inner Edania / finish For the Throne, then exchange Gold Bars at that throne.',
    decemberPatch, 'tools/16242', {
      target: 15, detailsTitle: 'Twilight of the End exchanges',
      details: [
        'Complete I-XV in order. Each of I-X costs 10 Gold Bars (1,000G each). XI-XV cost 30 bars each.',
        'Aphrodon gives an earring. Hermesia gives Condensed Twilight Echo I, Magaia gives II, and Aresion or Voidekaia gives III.',
      ],
    }),
  daily('pvp', 'Red Battlefield / PvP match', 'RBF personal reminder / no daily limit', battlefield, 'tools/715001'),
  weekly('rbf-caphras', 'Red Battlefield / Caphras Stone x30', 'PvP / 3 Battlefield Tokens per exchange, reset assumed',
    battlefield, 'tools/721003', { target: 7 }),
  weekly('rbf-box', 'Red Battlefield / Gold Bar Box', 'PvP / 50 Battlefield Tokens per exchange, reset assumed',
    battlefield, 'tools/16242', { target: 3 }),
  ...[
    ['orcs', 'Orc Camp', '1,000 Red Orcs'],
    ['bloody', 'Bloody Monastery', '1,500 Cultists'],
    ['fogans', 'Swamp Fogan Habitat', '1,000 Swamp Fogans'],
    ['nagas', 'Swamp Naga Habitat', '1,500 Swamp Nagas'],
    ['castle', 'Castle Ruins', '2,000 Al Rhundi Rebels'],
    ['biraghi', 'Biraghi Den', '2,000 Bandits'],
    ['imps', 'Altar Imp Habitat', '1,000 Altar Imps'],
  ].map(([id, name, kills]) => daily(id, 'Elvia / ' + name,
    'Lv. 60+ after Obsidian Ashes / defeat ' + kills, foundry('elvias-realm-hadum-server-guide'), 'tools/715001')),
  ...[
    ['saunil', 'Saunil Camp', '1,350 Saunils'],
    ['rhutum', 'Rhutum Sentry Post', '1,650 Rhutums'],
    ['giants', 'Gehaku Plain', '1,600 Giants'],
    ['hexe', 'Hexe Sanctuary', '1,600 Skeletons'],
    ['trolls', 'Anti-Troll Fortification', '200 Trolls'],
  ].map(([id, name, kills]) => daily(id, 'Elvia / ' + name,
    'Lv. 60+ on Elvia / defeat ' + kills, foundry('calpheon-elvias-realm-guide'), 'tools/715001')),
  weekly('altar', 'Altar of Blood', "Best stage per Family / weekly reward to Black Spirit's Safe", resets, 'tools/715001', { sunday: true }),
  weekly('pit', 'Pit of the Undying', 'One weekly challenge / choose a difficulty', atlas, 'tools/715001'),
  weekly('gladios', 'Gladios / Kyvela Chest', 'Atoraxxion / solo weekly challenge in Red Heart', 'https://www.sa.playblackdesert.com/PT-BR/Wiki?wikiNo=433', 'tools/16242'),
  ...['Vahmalkea / Desert Chest', 'Sycrakea / Abyssal Chest', 'Yolunakea / Scalding Chest', 'Orzekea / Void Chest']
    .map(name => weekly(name.split(' ')[0].toLowerCase(), name, 'Atoraxxion / defeat the final boss and claim the weekly chest', atlas, 'tools/16242')),
  ...[
    ["Dragon's Fang", 'HP / 1,000 at Sherekhan Necropolis'],
    ['Tranquil Tinniolum', 'HP / 1,000 at Forest Ronaros'],
    ["Blood Wolf's Oath", 'HP / 1,500 at Blood Wolf Settlement'],
    ["Valtarra's Memory", 'MP / 250 enemies and 250 feathers at Navarn Steppe'],
    ["Katzvariak's Venom", 'MP / 1,500 at Tshira Ruins'],
    ["Narc's Solace", 'MP / 1,000 at Manshaum Forest'],
  ].map(([label, hint]) => weekly(label.split(' ')[0].toLowerCase().replace("'s", ''), label,
    'Infinite potion ' + hint, potions, 'tools/16017')),
];

export const catalog = [...personal, ...world, ...events, ...life, ...combat, ...edania, origin];
export const byId = new Map(catalog.map(t => [t.id, t]));
export const featured = new Set(['garmoth', 'donghae', 'hwanghae', 'edana', 'embers', 'crystals', 'grim-daily', 'cake']);
export const legacy = new Set(['pig', 'sangoon', 'bulgasal', 'uturi']);
