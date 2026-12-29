import wikiRows from './wiki.json' with { type: 'json' }

export type Guide = {
  author?: string
  playerHandle?: string
  region?: string
  updated?: number
  mine?: boolean
  slug: string
  title: string
  summary: string
  topic: string
  art: string
  sections: [string, string][]
  tool: string
  sources: number[]
  minutes: number
}
export type GuidePreview = Omit<Guide, 'sections' | 'sources' | 'tool'>
function guide(
  slug: string,
  title: string,
  summary: string,
  topic: string,
  art: string,
  tool: string,
  sources: number[],
  sections: [string, string][],
): Guide {
  const words = sections.flat().join(' ').split(/\s+/).length
  return { slug, title, summary, topic, art, tool, sources, sections, minutes: Math.max(1, Math.ceil(words / 180)) }
}
export const guides: Guide[] = [
  guide(
    'gear-progression',
    'Gear Progression Guide',
    'Plan your next upgrade, from season gear to Sovereign weapons.',
    'Gear Upgrade',
    'drakania',
    '/character/default',
    [487, 488, 262, 415, 419, 475],
    [
      [
        'Start with the Season Pass',
        'On a season character, open the Season Pass and check your first unclaimed reward. The renewed pass awards PEN Tuvala equipment as you level. Claim the pieces, equip them, and keep track of the slots still waiting for a reward. Check season graduation requirements before investing in replacements.',
      ],
      [
        'Build a baseline',
        'Open the Gear Planner and create a build with your class and actual equipment. Compare its main AP, awakening AP and DP to the values in your in-game inventory. Account-wide bonuses from adventure logs and character progression explain many early differences. Record those before testing an upgrade.',
      ],
      [
        'Claim the available upgrades',
        'At level 60, check the Olvia Academy emblem beside the minimap. Enrollment and course rewards can cover expensive slots. Review the current HYPERBOOST guide for your region, then compare the available Blackstar choices with what you already own. Open a choice box on the right class and check whether it contains a main, awakening or sub-weapon.',
      ],
      [
        'Choose a target',
        'Pick a monster zone you want to run and check both its attack and defense requirements. Copy your baseline to a second build. Change a single slot in the copy, then check whether the increase crosses an AP or DP bracket. If two upgrades reach the same target, include sale tax, extraction fees and the price of any materials already in your storage.',
      ],
      [
        'Plan for Sovereign',
        'For the standard weapon path, start with a PEN Blackstar in the slot you intend to upgrade. Compare a second matching PEN Blackstar, a Flame of the Primordial, or the eligible PEN boss weapon at Caphras level 20 with a Gem of Twilight. Check the current crafting rules at Mount Ahshi before committing either weapon. Shai has separate Artina Sol rules.',
      ],
      [
        'Save a recovery point',
        'Keep your current build alongside the target build. Give each a name that records its purpose, such as “Current PvE” and “Next AP bracket”. Once you have the new item in game, update the baseline and check your next target against a real grind session.',
      ],
    ],
  ),
  guide(
    'where-to-grind',
    'Choosing Your Next Grind Spot',
    'Compare loot, AP requirements and real silver per hour.',
    'Grinding',
    'grind',
    '/grind-tracker/best-grind-spots',
    [261, 145, 481, 253],
    [
      [
        'Decide what counts',
        'Pick one goal before comparing zones. A rare treasure piece, combat EXP, steady silver and maximum Agris efficiency can lead to different choices. Use the same class and specialization for a first comparison.',
      ],
      [
        'Shortlist two zones',
        'Filter by your offensive and defensive stats. Check your in-game Monster Zone Info for current recommendations and any special mechanics. A zone where you regularly have to break rotation to heal may pay less than a lower recommendation with a faster clear.',
      ],
      [
        'Run a fair test',
        'Log two sessions with the same duration, loot scroll, pets and consumables. Record junk quantity, extra drops, repair costs and travel time separately. For a 30-minute test, double the net silver to estimate an hourly rate. Do not double consumable costs if you already entered the full hour’s cost.',
      ],
      [
        'Separate rare drops',
        'Keep a second total without the best drop. Compare that number over several runs before switching your regular spot. For an Agris comparison, divide the extra junk revenue by the points actually spent.',
      ],
    ],
  ),
  guide(
    'sovereign-weapons',
    'Sovereign Weapons',
    'Choose a crafting route and check the materials before you travel.',
    'Gear Upgrade',
    'seraph',
    '/enhancing-simulator',
    [415, 146, 161],
    [
      [
        'Match the weapon slot',
        'Choose the slot first. Keep the PEN Blackstar you intend to convert separate from the material weapon. Confirm your choice in the crafting screen at Bonghwang’s statue on Mount Ahshi in Hwanghae.',
      ],
      [
        'Compare three routes',
        'The standard recipes pair a PEN Blackstar with another PEN Blackstar, with a Flame of the Primordial, or with an eligible PEN boss weapon enhanced to Caphras level 20 and a Gem of Twilight. Compare the cost of the missing materials, including any stones still needed for the boss weapon.',
      ],
      [
        'Budget beyond crafting',
        'Crafting and enhancement are separate expenses. Choose a target enhancement level, check the current probability and record the cost of each attempt. Compare the finished build with the weapon you currently use. Check Shai’s dedicated Artina Sol instructions if applicable.',
      ],
    ],
  ),
  guide(
    'world-bosses',
    'World Bosses & Spawn Times',
    'Set regional alarms and prepare a character for each encounter.',
    'Bosses',
    'dragon',
    '/boss-timer',
    [83, 482, 305],
    [
      [
        'Check the server region',
        'Choose the PC region where your family plays. The schedule uses recurring regional slots. Inspect the time zone in the timer before comparing it with a guild announcement. Some bosses share a spawn, so choose which fight to attend first.',
      ],
      [
        'Prepare an alt',
        'Move a spare character to a safe spot near the boss, repair gear, and leave room for loot. Keep the character out of the attack area until you are ready. For Vell, organize a ship or ask for a ride before the departure window.',
      ],
      [
        'Set reminders',
        'Enable the bell for each boss you want to attend. Add a lead time that leaves enough time to change characters or travel. Keep the page open and test your alert sound. Maintenance, special events and random boss substitutions can change the schedule.',
      ],
    ],
  ),
  guide(
    'mythical-horses',
    'Mythical Horses',
    'Prepare two Dream Horses for Mythical Awakening.',
    'Life Skills',
    'horses',
    '/checklist',
    [252, 72],
    [
      [
        'Choose the ability you want',
        'Mythical Arduanatt extends aerial movement, Diné can cross water, and Doom offers combat and group mobility. Compare these with the routes you actually ride.',
      ],
      [
        'Prepare a pair',
        'You need a male and female Dream Horse of the same type at level 30 or above and a Mythical Censer. Check the stable for the horses you plan to use and remove equipment you want to keep.',
      ],
      [
        'Plan repeated attempts',
        'Record your censer materials and set collection reminders. Check the stable’s displayed success chance each time. A successful Mythical Horse cannot be listed on the horse market, so choose the type carefully.',
      ],
    ],
  ),
  guide(
    'olvia-academy',
    'Olvia Academy Enrollment',
    'Find the enrollment quest and choose your first courses.',
    'Getting Started',
    'academy',
    '/checklist',
    [488, 487, 262],
    [
      [
        'Find the emblem',
        'Log in with a level 60 or higher character and select the Olvia Academy emblem to the left of the minimap. Enable General quests in the quest window before following the navigation.',
      ],
      [
        'Check the enrollment rewards',
        'Finish enrollment and look in Challenges for any reward boxes available to your family. Compare the contents with existing gear before choosing a weapon. Event eligibility can change with each intake.',
      ],
      [
        'Choose a weekly rhythm',
        'Use the academy interface to see incomplete lessons and weekly quests. Start with a combat or life skill course that fits the character you are playing. Add the repeatable tasks to your checklist so you can distinguish them from one-time journal rewards.',
      ],
    ],
  ),
  guide(
    'ancient-anvil',
    'Enhancement & the Ancient Anvil',
    'Track failstacks, Agris Essence and the cost of a protected attempt.',
    'Enhancing',
    'relic',
    '/enhancing-simulator',
    [48, 402],
    [
      [
        'Read the enhancement window',
        'Summon the Black Spirit and open Enhancement. Select the item and inspect its material, current success chance and failure penalty. Set those same inputs in the simulator.',
      ],
      [
        'Track two counters',
        'The enhancement chance increase, often called a failstack, affects the roll. Agris Essence tracks eligible failures toward the Ancient Anvil guarantee. Check the item and enhancement level carefully before assuming a different piece shares the same counter.',
      ],
      [
        'Set a limit',
        'Compare a protected attempt with the recovery cost after a downgrade. Reserve repairs and enough materials to get back to your current level. A simulation estimates outcomes over many rolls and cannot predict your next result. When the anvil is full, verify that the game displays the guaranteed attempt.',
      ],
    ],
  ),
  guide(
    'crystals',
    'Crystal Presets for PvE',
    'Build a safe baseline and compare it with a damage preset.',
    'Gear Upgrade',
    'crystals',
    '/crystal-planner/user',
    [319, 261],
    [
      [
        'Register the crystals',
        'Open the crystal interface from your inventory. Register crystals in the crystal inventory first, then assign them to a preset. Look for restricted groups and locked slots before acquiring duplicates.',
      ],
      [
        'Save a low-risk set',
        'Keep a set of replaceable crystals for a new rotation. A mix of survivability, speed and accuracy can be more useful than extra damage if you are interrupted or missing attacks.',
      ],
      [
        'Test a second preset',
        'Change one group at a time and compare totals. Keep the original available until you have tested the replacement. Read the in-game confirmation carefully because removing a registered crystal can destroy it while extraction preserves it.',
      ],
    ],
  ),
  guide(
    'infinite-potions',
    'The Infinite Potions',
    'Track Ornette’s and Odore’s Spirit Essence and pair them with a fairy.',
    'Quality of Life',
    'ruins',
    '/character/default/treasures',
    [159, 149],
    [
      [
        'Choose an essence',
        'Ornette’s Spirit Essence recovers HP. Odore’s Spirit Essence recovers MP, WP or SP depending on the class. Start with the resource that most often interrupts your rotation.',
      ],
      [
        'Track by ingredient',
        'Open the Treasures section in the Gear Planner. For each ingredient, record completed pieces and partial materials separately. Look up its current sources and exchange NPC in the official Treasures reference. Compare the time cost of farming with the regional price of a complete potion.',
      ],
      [
        'Set the right threshold',
        'After assembling the potion, place it where your character can use it and review Miraculous Cheer on your fairy. Set a recovery threshold that leaves room for the potion cooldown. Test in a safe area before a difficult grind.',
      ],
    ],
  ),
  guide(
    'agris-fever',
    'Getting More from Agris Fever',
    'Measure the extra junk revenue from each point you spend.',
    'Grinding',
    'crescent',
    '/grind-tracker/user/summary',
    [145, 328],
    [
      [
        'Unlock Agris Fever',
        'Agris Fever activates at level 56. The Book of Margahan in your Adventure Log Bookshelf improves daily recovery, maximum point capacity and junk item benefits. Check which chapter rewards your family has already claimed.',
      ],
      [
        'Compare point efficiency',
        'Log a short run with Agris disabled. Repeat with the same scroll, rotation and pets with Agris enabled. Record the points consumed, then divide the added junk value by that number. This compares zones that consume points at very different rates.',
      ],
      [
        'Decide when to spend',
        'If points are close to the cap, schedule a session before the next recovery. If points are scarce, reserve them for a rotation where your tests show the biggest gain per point. Keep rare drops out of this comparison.',
      ],
    ],
  ),
  guide(
    'caphras',
    'Caphras Level Planning',
    'Work out how many stones you need and the cost of extracting them.',
    'Enhancing',
    'craft',
    '/caphras-calculator',
    [146, 49],
    [
      [
        'Check the item and its level',
        'Caphras requirements vary between equipment types and grades. Use the exact piece, current Caphras level and partial progress shown in the Black Spirit enhancement window.',
      ],
      [
        'Pick the target',
        'Choose the next level that gives you the stat you need, or the level required for a conversion. Price the difference between the current and target levels. Deduct stones on hand to find the amount you still need to buy.',
      ],
      [
        'Include extraction costs',
        'The published standard extraction rule returns 95% of the stones and charges 100,000 silver per extracted stone. Temporary events can change both figures. Verify the in-game preview and confirm whether your future crafting path consumes the enhanced piece first.',
      ],
    ],
  ),
  guide(
    'central-market',
    'Central Market Basics',
    'Check stock, compare orders and estimate actual sale proceeds.',
    'Market',
    'market',
    '/market',
    [47, 43],
    [
      [
        'Fund the warehouse',
        'Transfer silver or items to the market warehouse, then open the Central Market from the main menu. Choose the correct region here and search by item name. Check the enhancement level before comparing prices.',
      ],
      [
        'Distinguish a quote from a sale',
        'The base price is a reference. Review current listings and orders to see whether you can trade at that level. Zero stock can mean a wait even when the most recent sale was inexpensive.',
      ],
      [
        'Estimate the payout',
        'Enter your quantity and sale price into the tax calculator. Apply your actual bonuses and compare the net result with the cost of the materials. Use the in-game collection screen to confirm the final payout.',
      ],
    ],
  ),
  guide(
    'imperial-delivery',
    'Imperial Cooking & Alchemy',
    'Compare the value of turning in boxes with selling their contents.',
    'Life Skills',
    'meals',
    '/imperial-crates',
    [133, 27, 26],
    [
      [
        'Choose the delivery type',
        'Look up your cooking or alchemy rank, relevant mastery and current daily delivery allowance. Use those limits when comparing boxes. Store dishes or elixirs close to a delivery manager.',
      ],
      [
        'Calculate the opportunity cost',
        'For purchased ingredients, use the amount you would pay now. For stock you already own, compare against the net amount you could collect by selling it. Include the required units per box and check rare recipe substitutions in game.',
      ],
      [
        'Pack and deliver',
        'Open Processing and select Imperial Cuisine or Imperial Alchemy. Confirm the preview before packing a large batch. Equip your mastery gear before selling, and check remaining deliveries at the manager.',
      ],
    ],
  ),
  guide(
    'artifacts',
    'Artifacts & Lightstone Sets',
    'Choose the combination first and then fill the remaining stats.',
    'Gear Upgrade',
    'lightstone',
    '/artifacts/combat/lightstone/sets',
    [250, 246],
    [
      [
        'Separate the bonuses',
        'Artifacts are equipment. Lightstones are socketed into them. Count each individual effect, then add a combination effect only if the required stones are present together.',
      ],
      [
        'Plan the combination',
        'Start with the activity you want to improve. Compare an offensive set with one that addresses accuracy, survivability or mastery. Check the required counts and the cost of each missing stone.',
      ],
      [
        'Check the finished preset',
        'Save your existing preset first. Apply the set to the build you intend to use and confirm the active combination in game. Review extraction rules before moving a valuable stone between artifacts.',
      ],
    ],
  ),
  guide(
    'fairy-laila',
    'Fairy Laila & Auto Potions',
    'Unlock a fairy and prepare your first automatic recovery setup.',
    'Quality of Life',
    'fairy',
    '/consumable-planner/user',
    [149, 159],
    [
      [
        'Meet Theiah',
        'At level 53, check Suggested quests for the Fairy, Mysterious Companion chain. You also need to complete an eligible main quest for your starting route. Follow the first objective to Fairy Queen Theiah.',
      ],
      [
        'Inspect the fairy’s skills',
        'Use the sealed wings and inspect tier and skills before spending growth materials. Miraculous Cheer is the recovery skill. Continuous Care handles supported consumables. Check the rank to see the available cooldown or slot limit.',
      ],
      [
        'Test the setup',
        'Set HP and resource thresholds and put compatible potions in an accessible inventory. Test the behavior in a safe zone and keep manual recovery keys available. For Continuous Care, verify conflicting food and elixir effects before a long rotation.',
      ],
    ],
  ),
  guide(
    'kharazad',
    'Crafting Kharazad Accessories',
    'Compare manufacture with upgrading an existing Deboreka accessory.',
    'Gear Upgrade',
    'treasure',
    '/character/default',
    [419, 472],
    [
      [
        'Check quest and exchange options',
        'Before buying materials, check support quests and the Deboreka exchange route. The TET and PEN Deboreka paths result in different Kharazad stages, which changes the cost of reaching a target.',
      ],
      [
        'Price a manufacture recipe',
        'The published base recipe for each slot uses 50 Essence of Dawn, 300 Magical Shards and one matching Deboreka accessory. Use Manufacture in Processing. Confirm your accessory type before starting.',
      ],
      [
        'Account for the crystal',
        'These accessories use a different enhancement material from traditional duplicate-accessory enhancement. A failed attempt does not shatter the piece. Count the exclusive crystal effect in your comparison as well as the displayed AP.',
      ],
    ],
  ),
  guide(
    'node-wars',
    'Preparing for Node War',
    'Check the battlefield rules and coordinate your role before the fight.',
    'Node Wars',
    'fort',
    '/checklist',
    [56, 343, 344],
    [
      [
        'Confirm the territory',
        'Ask your officer which territory and ruleset the guild selected. Check current equipment caps, attendance requirements, registration time and start time for your region. The details can change when a season turns over.',
      ],
      [
        'Prepare by role',
        'Build a preset for your assignment. Review protected movement, recovery, crowd control and the ability to disengage. Players assigned to construction should confirm supplies with the officer organizing annexes.',
      ],
      [
        'Before the call',
        'Repair gear, refill supplies, select the correct crystals and save the rally position. Confirm the command channel, primary target caller and regroup plan. Add the repeatable checks to your war-day checklist.',
      ],
    ],
  ),
  guide(
    'solare',
    'Arena of Solare',
    'Build a three-player plan around equalized equipment.',
    'PvP',
    'battle',
    '/skill-addon-planner/user',
    [255, 187],
    [
      [
        'Prepare arena gear',
        'Open Arena of Solare and inspect the available arena equipment. The three-versus-three mode uses its own equipment pool. Verify the active queue and current season before preparing a ranked session.',
      ],
      [
        'Pick a first target',
        'Discuss who can initiate, who will follow with damage and who will cover recovery. Choose a short name for the first target. Agree on a fallback position when a teammate needs to recover.',
      ],
      [
        'Review one exchange',
        'After each match, pick one moment where the team lost control. Test a different opening, defensive cooldown or follow-up. Practice that specific exchange before changing an entire skill setup.',
      ],
    ],
  ),
  guide(
    'adventure-logs',
    'Adventure Logs & Family Stats',
    'Find unclaimed AP, DP and Agris rewards on the bookshelf.',
    'Journals',
    'tavern',
    '/character/default/journals',
    [328, 313, 145],
    [
      [
        'Open the bookshelf',
        'Use the Adventure menu to open Adventure Log Bookshelf. Journal objectives and their rewards are shared across your family. Identify the bookshelf and volume before following a chapter checklist.',
      ],
      [
        'Plan the route',
        'Read the chapter objective and note the NPCs, items and travel required. Group nearby objectives together. Claim completed chapters in the book so the next chapter and family benefits can become available.',
      ],
      [
        'Reconcile stats',
        'Compare your account-wide AP, DP and other unlocked bonuses with Obtainable Stats. Add only claimed rewards to the Gear Planner. Keep journal bonuses separate from item stats when copying a build.',
      ],
    ],
  ),
  guide(
    'tag-characters',
    'Tagging a Second Character',
    'Share gear and EXP while trying a different class.',
    'Quality of Life',
    'adventure',
    '/character/default',
    [363, 481],
    [
      [
        'Prepare the pair',
        'Choose two eligible characters and open the tag interface by the mount and fairy controls. Check the location requirements for your characters and review whether they will travel together.',
      ],
      [
        'Preview item copy',
        'Select the equipped items you want to copy and read the quoted cost before confirming. Some pieces and activities have restrictions. Check both inventories after copying and save the second character’s skill setup separately.',
      ],
      [
        'Collect shared EXP',
        'Open the tag interface on the receiving character and claim available EXP. Check quest gates when leveling. Before removing a tag, inspect the warning about copied items and any unclaimed progress.',
      ],
    ],
  ),
  guide(
    'skill-addons',
    'Planning Skill Add-ons',
    'Match buffs and debuffs to the order you actually use skills.',
    'PvP',
    'skills',
    '/skill-addon-planner/user',
    [187, 50],
    [
      [
        'List the rotation',
        'Start with the skills you use near the beginning of a normal rotation. Separate frequently used skills from rare finishers. The six available add-on slots unlock at levels 50, 52, 54, 56, 58 and 60.',
      ],
      [
        'Keep useful effects active',
        'Put short buffs or debuffs on a reliable skill that hits early. Check the effect duration against the skill cooldown. Avoid assigning identical effects to successive skills unless you need to refresh them.',
      ],
      [
        'Try it in practice',
        'Save one baseline and one alternate. Run both against the same target and observe which effects fall off during movement. Adjust one slot and repeat before sharing your preset.',
      ],
    ],
  ),
  guide(
    'workers',
    'A First Worker Network',
    'Connect a production node and keep raw materials flowing.',
    'Life Skills',
    'family',
    '/market',
    [20, 40, 19],
    [
      [
        'Work backward from the recipe',
        'Pick an ingredient used in a recipe you already make. Identify a production node that supplies it and choose a nearby town with room for a worker and space in storage.',
      ],
      [
        'Connect and hire',
        'Explore the nodes along the route, invest contribution to connect them and activate the production subnode. Visit a Work Supervisor to review worker contracts. Compare movement speed and work speed for the route.',
      ],
      [
        'Check the actual return',
        'Assign the worker, replenish stamina and note how long a cycle takes. Check storage after a few cycles. Compare output with the silver cost of buying the ingredient, including food and the contribution tied up in the route.',
      ],
    ],
  ),
  guide(
    'magnus',
    'The Magnus & Remote Storage',
    'Unlock well travel and reach storage in other regions.',
    'Getting Started',
    'dungeon',
    '/checklist',
    [309, 43],
    [
      [
        'Check quest eligibility',
        'Look for the Abyss One questline from the Black Spirit. Complete the required main story progress for your chosen starting zone. Follow the quest markers to the first well and enter the instance.',
      ],
      [
        'Work through the anomalies',
        'Use each room’s objective and prompts to solve the puzzle. If a sequence stalls, check the available retry options before leaving. Keep track of which Abyssal Veins you have opened.',
      ],
      [
        'Use the rewards',
        'Confirm your unlocked travel destinations and remote storage access in town. Review the PEN boss defense reward and the class-specific Abyssal Legacy skill. Check equipment you already own before choosing a slot.',
      ],
    ],
  ),
  guide(
    'redeem-coupons',
    'Redeeming Coupon Codes',
    'Copy a code, choose a region and collect the rewards in game.',
    'Quality of Life',
    'season',
    '/coupons',
    [165, 61, 397],
    [
      [
        'Check eligibility',
        'Match the announcement to your platform and region. Look for any event-specific restrictions and read the deadline carefully. A before-maintenance deadline can arrive earlier than the end of the calendar day.',
      ],
      [
        'Redeem a code',
        'Copy the code and use Redeem Coupon Code from the in-game menu, or open the publisher’s redemption page. Confirm your account, family and region there. A copy action on this site does not contact the game.',
      ],
      [
        'Collect the items',
        'Check Web Storage, in-game mail and the event’s notes. Some rewards have a separate claim or item-expiration deadline. Mark the code claimed here only after the publisher accepts it.',
      ],
    ],
  ),
]
export const featuredGuides = [guides[0], guides[1], guides[2], guides[3], guides[4]]
export const guideTopics = Array.from(new Set(guides.map((g) => g.topic)))
export const guideLink = (slug: string) => '/guides/post/' + slug
export const wiki = wikiRows.map(([name, id, topic]) => ({
  name: String(name),
  id: Number(id),
  topic: String(topic),
  url: 'https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=' + id,
}))
