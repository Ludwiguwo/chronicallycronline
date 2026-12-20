# Gear comparisons

Checked 19 December 2026. Stats use the [PC catalog](equipment-data.md),
[brackets](../src/gear/SOURCES.md) and [Spots](../src/grind/SOURCES.md).
Regional prices come from [Arsha](../src/market/SOURCES.md). Availability,
quests and stats on console or another patch can differ. The draft, alternatives
and snapshots are local per region. No account or character import is assumed.

## Gear workspace

Choose a slot from the PC equipment wheel to edit the regional draft.
There are 15 positions around the wheel and an Alchemy stone in the
center. The original Lightstone set and Crystal preset slots remain
editable outside the wheel for existing builds. The Adventurer’s Tome
marker is a reference. Use **Auxiliary equipment** to set the Book slot
and its effects.

The build list shows class, AP, awakening AP, DP and Gear Score. Gear
Score is the average of AP and awakening AP rounded down, plus DP.
Start a new draft, save a named snapshot, or load a copy of a snapshot.
Saved builds can be renamed, cloned, compared and deleted. The draft
and up to 30 named snapshots are stored locally for each region.

In Character, record class, specialization, level, a display name and
notes. The starting character level is 60. Sheet totals start from a
1/1/1 character baseline and add +1 DP at level 56 and +1 AP and
awakening AP at level 60 (2/2/2 naked at level 60, or 12/12/12 with all
journals); manual base sheet fields supersede the automatic baseline.
For matching verified weapon series whose official AP range has a
half-point midpoint (15 verified families across Sovereign, Blackstar,
Kzarka, Dandelion, Kutum, Nouver and Tuvala, with explicit range checks
taking precedence), sheet calculation floors the midpoint without
mutating stored catalog values; Shai Sol, manual, unverified and
distinct-stat pieces keep their stored values and missing ranges are
not inferred. Enter each fitness level
from 0 to 50. Breath supplies stamina, Strength supplies weight, and Health
supplies HP and MP, WP or SP. Leave a bonus blank to use the verified
value for its fitness level. At level 29, Breath gives 475 stamina,
Strength gives 38.5 LT and Health gives 190 MP, WP or SP. Level 50
Strength needs a manual weight value. Use zero for bonuses already
included in your entered stats. Life skill ranks supply base mastery
in Life skill gear. Character links to the fitness and rank sources.

Auxiliary equipment covers Book, Back and four outfit pieces. The
included choices are a small reference set. Enter unsupported items
and their tooltip effects manually. Blank cost means unknown and zero
means owned. Sun and Moon are optional server bonuses. Sun adds one
sheet AP to both hands, and Moon adds one sheet DP.

Under **Sovereign reforges**, each catalog-verified Sovereign main-hand,
awakening or off-hand weapon has five slots. Choose one of 22 Normal and
HAN options. Each stat category can appear only once per weapon, even
across grades. Enter planned stone prices manually. Leave a price blank
when unknown or enter zero for an owned stone. The saved choices apply
only to the matching weapon ID in that hand. Removing or swapping the
weapon suspends its effects and costs. Equipping the same weapon again
restores them unless you have since saved a different setup in that hand.

In Export, choose the draft or a snapshot and select what to include in a
PNG or read-only link. The PNG can show the build name and custom labels.
The link carries selected gear, stats, planned silver, and recognized
crystal and consumable labels in the URL. Personal notes, build names and
custom text stay outside the URL. Review the selected sections before
sharing. Opening the link displays a card separately from the recipient’s
draft. The PNG and link omit gear rows superseded by active presets.
Selected totals can reflect active Sovereign reforges. The card does not
list individual stones.

## Life skill gear

Open **Life skill gear** to maintain one loadout for each of the 11 life
skills in a build. Equipment, crystal and consumable selections are kept
separate from combat gear. Save the build as a snapshot to keep those
loadouts with it.

The workspace shows mastery, Life EXP and planned equipment silver for
the selected skill. Base mastery comes from the rank and level entered in
Character and caps at 800 before equipment and other bonuses. Enter an
override or clear the field to use the character rank. Bartering skips
rank, equipment and general mastery bonuses. Choose the active gathering
tool when several are saved. Select supported equipment families and tiers or enter custom
names and tooltip values. The catalog supplies known mastery and Life EXP
values for selected items. Other item-specific effects are outside these
totals. An unknown equipment price leaves a known subtotal.

**Copy equipment to another skill** copies compatible items after
confirmation if the destination already has equipment. The destination’s
crystals, consumables and base mastery stay with that loadout. PNGs and
read-only links cover the combat build. Life skill loadouts are saved
with the local build.

## Selection and prices

The picker filters by class and slot. Search by name, shorthand or tier,
and preview changes against the equipped piece with the pointer or keyboard.
The level strip uses exact catalog tiers. Sorts use available grade and
stat fields for AP, accuracy, damage reduction and evasion. Popularity
counts saved builds for the selected class and region. Additional armor
stats cover 80 verified enhancement states across 10 item IDs, including
both Dahn and Ator variants and Edana armor. The lookup uses exact tiers
without Caphras. The picker shows applicable Boss Gear and Dead God’s
Armor set thresholds. Each active threshold contributes once to tracked
stats, so bonuses at lower thresholds still apply as more pieces are
added. Custom items accept supported tooltip stats.

For eligible slots, switch the picker to **Arena of Solare** to equip
named [AoS] Resolute gear. Weapons cover Warrior’s main hand, awakening
and off-hand. Armor and accessories are available to all classes. Each
weapon and armor piece has two sockets with slot-specific gem choices.
Both rings and both earrings use the same options for their respective
slot type. Arena gear uses fixed sheet stats and costs zero silver.
Its armor counts toward Boss Gear thresholds. Enhancement and Market
handoffs are unavailable for arena pieces, and Find upgrades skips
occupied arena slots.

The [December update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
replaced Agent's old awakening watch. [BDX changes](https://bdx.gg/items/changes/)
identify the Wraith Scythes. The [DVG CN tables](https://bd.dvg.cn/item_info.php?id=747431) supply
391 Wraith Scythe AP ranges and accuracy entries and 360 Cron and pity
transitions. Monster AP comes from 139 individual panels and 252 matching
family values marked `monsterSeries`. Rates, soft caps, Caphras, grades and
reform descriptions use family estimates. See the [Agent data checks](equipment-data.md#agent-awakening-on-pc)
for patch and region limits.

A reform replaces the whole item. Both Fiery Sovereign weapons add three
displayed points to their respective hand. The shield gains HP and stamina.
A Kharazad belt cup contributes bonus All AP and DR. None of these effects
is added again. See the [Sovereign heart change](https://garmoth.com/guides/post/free-garmoth-heart)
and [cup table](https://www.blackdesertfoundry.com/ekleta-apeiron-accessories-guide/).
Passive monster AP, All AP and bonus DR are separate from the sheet.
Artifact pairs count both items. Use supported presets for modeled effects
and enter the remaining alchemy buffs, set effects, reforges or species
modifiers from the game tooltip. Unlisted subjects use [approved Pearl Abyss
artwork](gear-grind-art.md) where verified and a neutral fallback elsewhere.

Only single-level rows with the expected name, numeric ID and raw level can
fund a catalog selection. The regional API requests up to 16 IDs at a time
and checks every response and region. An unavailable or grouped tier stays
unpriced. A stock shortage is shown as an order or excluded by the stock
filter. Regional base prices may lag 30 minutes and need no seller tax.
Stock is checked across repeated purchases when that filter is on.
An explicit zero denotes ownership. Changing an item, level, reform or
Caphras step in the editor invalidates the old cost. A direct Market
quote also checks the draft revision, slot and exact listing on return.
Legacy custom amounts and named armor quotes remain readable.

A PEN Griffon's Helmet goes from 80 DP at C0 to 90 DP at C10 for 7,224
stones. From C9 the material quote uses only the difference in cumulative
stone counts, priced with item 721003. Likewise the Inverted Heart uses
9771, never the unprocessed heart. Material totals for a selected cup,
heart or Caphras step require the prior item and its cost. The UI shows
the quantity and existing expense. No extraction credit is assumed.

## Progress and presets

Journals tracks individual Bartali chapters and selected quest and event
rewards. The older regional quest completions and the consolidated Olvia
reward share a single sheet bonus. Select earned entries once so the
calculation can apply them without repeating stats entered in the sheet.

Passives & Fame tracks guild skill ranks and fame thresholds. Choose
learned ranks and unlocks. The class catalog covers all 32 classes,
including Agent, with 106 class-specific skills across 799 ranks and
three shared skills. Each catalog rank has a required character level.
Effects add up through the selected rank. Prime passives require
Succession, as do the Witch and Wizard skills Burning Pulse, Freezing
Gaze, Luminous Touch and Magnificent Steps. Corsair’s Sea Lungs
is available across specializations. All five ranks of Agent’s Prime:
Hexround: Overclock require level 56. Custom rows accept a learned rank
and the total effect from the tooltip.
Treasure progress tracks collection, pieces or enhancement where
applicable. Filter by category or completion. The main count excludes
Other treasures. The telescope checklist separates Tungrad Ruins,
City of the Dead, and the shared drop or Ulubala exchange. Krogdalo’s
Sanctuary tracks Mythical horses. Tier 9 Dream Horses have their own
checklist.

Crystals, Consumables, Skill add-ons and Artifacts & lightstones each
hold up to 20 named presets per build. Select the active preset, rename
or duplicate one, or copy a preset from a saved build. Choose from the
available catalog or enter custom items and effects. Download the active
preset as JSON or paste a same-kind export to import it as a new preset.
Compare the active preset’s effects with another saved preset of that
kind. Gear marks slots whose saved entries are superseded by the active
preset.

- **Crystals** displays 16 standard sockets, one outfit socket and six
  separate Dawn sockets. Select a socket with the mouse or arrow keys to
  add, replace or remove a crystal. Supported catalog entries have limits
  and set bonuses. Check socket eligibility in game; two quest standard
  sockets come from Cliff’s Olvia Academy Lv. 60 *A Gift for the Student*
  ([Dec 17 NA/EU release notes](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10989)),
  separate from awakening unlocks. Recommended setups live in
  `src/gear/crystalRecommendations.ts` (citing the
  [Aug 13 PC Edania crystal table](https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438)
  and build guides) and reference live `crystalCatalog` IDs only (no
  copied stat tables or quote assumptions). Recommendations fill the 12
  base standard sockets first (excluding unlock corners 0, 2, 14 and 16),
  then the bottom quest unlocks (14, 16), then the top awakening unlocks
  (0, 2); manual socket editing remains unrestricted. To add a new crystal
  to a recommendation, add its verified entry to `crystalCatalog` in
  `src/gear/presetData.ts` first, then reference its ID in
  `recommendedCrystals` with patch and source links. Any removed or
  renamed catalog ID fails closed in `recommendationLines` (`null`) until
  updated or removed.
- **Consumables** uses 332 observed public tooltip records across 14
  groups in the combat and Life skill editors. The records cover 73
  numeric tooltip fields, with individual calculations using the fields
  they support. The picker also retains existing Grind supplies. Regional
  quotes require a verified Grind catalog match. Enter prices manually
  for other timed entries. Without an explicit uses-per-hour override,
  Gear multiplies the price by 3,600 divided by the duration in seconds
  and rounds the result to whole silver. A 118,000-silver Special
  Calpheon Meal that lasts 120 minutes costs 59,000 silver per hour.
  Missing prices or use counts leave a partial cost. Persistent effects
  such as supported Pet and Node War entries have no hourly use or cost.

  The picker previews which entries a selection replaces. Villa, Cron
  Meal, Perfume, Draught, Pet and Furniture are single-select groups.
  Cron Meals replace ordinary Food and vice versa. Draughts replace
  Offensive, Defensive and Functional Elixirs and vice versa. Elixir
  Enhancers can coexist. Named conflicts include specific Feast and
  Elixir pairs. Compatible Foods, Church effects and Other entries can
  be combined. Recommended PvE bundles live in
  `src/gear/consumableRecommendations.ts` and reference live
  `gearConsumableCatalog` IDs only (no copied stat tables or baked
  quotes); `consumableRecommendationLines` fails closed (`null`) on any
  stale ID or `gearConsumableConflicts` violation, and hourly costs stay
  on existing regional quote and fixed vendor pricing logic. The
  [NA/EU Pearl Abyss notice](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=8591&countryType=en-US)
  confirms that Blessing of Mystic Beasts - All AP grants +15 All AP
  and replaces a furniture buff. The [market listing](https://api.arsha.io/v2/eu/item?id=767969&lang=en)
  identifies the scroll as item 767969. To add or update a
  bundle, verify the item in `src/gear/gearConsumables.ts` and
  `src/grind/catalog.ts` first, then update `recommendedConsumables`
  with its internal source links.
- **Add-ons** accepts up to six skills with two effects each and prevents
  duplicate skill selections. The catalog has 929 distinct class-and-skill
  name pairs across 32 classes. Search by name for the current class and
  specialization, then select a skill to fill in its tier. Awakening can
  list Main and Awakening groups. Agent’s Awakening group is empty, with
  Main skills still available. Classes with a fixed specialization use
  Default. Changing class or specialization here updates the draft.
  Saved catalog skills from other classes or specializations stay in
  the preset and become inactive. Custom skill names and tiers remain
  editable. The 20 effect options include self buffs, target debuffs, bleed,
  HP or MP recovery per target, and Down or Air Smash chances.
  Custom effects can be assigned to self or target. Target effects
  stay separate from the attacker’s stats. Totals keep the strongest
  contribution for each effect. Duration, damage over time, recovery
  and smash chances describe the selected effects. The PvP damage
  index applies the tracked target DR adjustment and leaves combat
  timing and on-hit outcomes outside the calculation.
- **Artifacts & lightstones** covers 50 artifacts, 84 individual
  lightstones including amplified versions, and 165 base recipes
  (83 combat and 82 life skill). Search original recipes and their
  available amplified variants. Equip two artifacts with two sockets
  each. Three-stone recipes leave room for a fourth stone. The matcher
  prefers a four-stone recipe when both sizes match. The set bonus is
  listed separately and added to the effects of the fitted stones.
  A custom set bonus can apply to four fitted stones when no known
  recipe matches. Catalog entries distinguish reform variants, such
  as base and Heralding Kabua.

## Comparing builds and combat scenarios

Compare your draft and saved builds with the same setup, or choose each
build's hand and consumable setup independently. The Inspector shows
modeled stats, a silver breakdown and a separate Tier 1, Tier 2 and Siege
cap reference. An unpriced line leaves a known subtotal. The Caps tab
compares tracked AP, awakening AP and bracket DR rate with listed limits.
Other comparisons need full in-game values. Supplemental stats in the
Inspector and comparisons reflect tracked contributions. Partial values
can omit base character stats or equipment effects missing from the catalog.

PvE uses the spot's sheet recommendations and the chosen hand's tracked
total monster AP. A spot's sheet AP recommendation and total AP cap are
separate values. Listed zones carry a full-rate AP band, an upper cap,
and a per-zone above-cap retention rate in percent (mostly 5%, with some
zones at 30%, 60% or 70%), editable as a scenario assumption and applied
before matching species damage and separate manual target DR. At Honglim
Base (1–834 at 2%, 835–1,080 at 100%, above 1,080 at 5%), 1,108 total
monster AP yields 1,081.4 with upper-cap retention alone and 264.08 across
both bands before species damage and target DR. Enter target DR, a manual
cap or above-cap retention to test other scenarios. The cap reference
covers 93 listed zones across 114 PC zones (including Centaurus Herd at
312 / 70% and Dehkia Roud Sulfur Mine at 1,130), compares tracked monster
AP for the selected build and hand with an optional manual override, and
treats unlisted zones as an unknown cap rather than uncapped. See the
[monster cap reference](https://garmoth.com/grind-tracker/monster-ap-caps),
[combat system overhaul](https://garmoth.com/guides/post/combat-system-overhaul)
and [spot patch notes](https://garmoth.com/patch-notes/spots/200).

PvP uses one build as the attacker and another as the defender.
Awakening skills use awakening AP. Succession and Absolute skills use
main-hand AP. Enter the skill modifier per hit, hit count, PvP and
matchup multipliers, effective critical chance and multiplier, and the
full special attack bonus for Back, Down or Air. Choose None to use a
special attack multiplier of one.

Enter full attacker accuracy and defender evasion to estimate hit rate
as `67 + 0.25 × (accuracy − evasion)` percent, bounded to 10–100%.
Accuracy and evasion of 400 each give 67%. Against 400 evasion, 300
accuracy gives 42% and 500 gives 92%. An explicit hit-rate override takes
priority. When neither source provides a rate, the estimate uses 100%.
Tracked accuracy and evasion are partial and serve as input hints.
See the [PvP calculator reference](https://garmoth.com/character/default/compare/pvp-damage).

The damage index uses tracked flat DR and bracket DR rate unless you
override those values. Tracked flat DR includes applicable equipment and
set effects and the attacker’s target DR adjustment. Enter full defender
HP to show the estimated index as a share of HP. Tracked HP is an input
hint. This estimate uses declared effective values and leaves mode caps
outside the calculation. PvE leaves skill and encounter mechanics outside
its estimate. Both views show their formulas.

The bracket reference starts with draft sheet stats and allows temporary
edits to current and target values. Numeric, saved-build and grind-spot
goals show both sheet gaps and bracket bonus differences where the data
is available. The Brackets reference runs through 500 AP or awakening
AP, 700 DP for flat DR, and 999 DP for DR rate. The reference gives
+299 AP at 451–452, rising by two per two sheet AP to +347 at 499–500.
It gives +101 flat DR at 531–535, rising by one per five DP to +134 at
696–700. DR rate stays at 30% from 401 to 999 DP. Extra Monster AP is
unknown above 450 AP. The core planner and Find upgrades use the
original ranges through 450 AP or awakening AP and 531 DP.
See the [public bracket tables](https://garmoth.com/character/default/brackets).

The upgrade list shows individual actions with gains and available
prices. Use **Find upgrades** for ranked routes.

## Ranking and transfer

Find upgrades targets the next sheet AP or awakening AP threshold, the
next flat DR or percentage DR threshold, or a zone's recommended sheet
attack and DP. Unknown zone DP leaves an attack-only comparison. The other
hand cannot satisfy an awakening target. The solver compares total silver
for the resulting draft, including unchanged planned amounts. Hours use
the remaining balance and positive personal regional net grind rate.

The [candidate filter](../src/gear/routes.ts) includes the equipped family,
named combat families such as Blackstar, boss and Slumbering Origin gear,
Apeiron, Deboreka, Tungrad and Vell, matching exchanges, exact Caphras
steps, applicable reforms, confirmed rewards and the player's saved
alternatives. A player can add any compatible catalog alternative with its
full expense or mark a spare owned. Slots can be locked. Empty slots are
excluded by default to avoid double counting a pasted sheet. New gear can
reduce passive bonuses. The preview shows those changes separately.

One replacement per slot must preserve both hands' sheet AP and total DP.
The search combines slots and caps gains at the target. For each partial
score it keeps the three cheapest routes with the same remaining scarce
claims, stock constraints and use of an imported estimate. It shows the
lowest three totals and retains a comparison with and without enhancement
when available. Missing prices remain visible among the choices. The search
does not model resale, arbitrary item chains or unentered crafting costs.
An unavailable component never silently becomes an owned item.

Enhancement and Crons links specify the raw target, region and item. For
an owned, equipped item the editor offers its next tier. For a proposed tier
it opens that target. A fully priced [Enhancement](../src/enhance/SOURCES.md)
average can return to Gear after explicit comparison. The previous tier of
that exact item must be in the draft with a known cost. An outbound slot
and revision must still match. The estimate is a saved one-level cost under
the chosen stack, pity and cost assumptions. It can be refreshed by
returning to Enhancement. A partial estimate cannot be imported. Apply
changes only the draft. Apply and fund proposes the full total to the grind
log, which keeps its own balance. The proposal expires if the draft changes.

## Resale preview

In **Find upgrades**, opt in for each outgoing item you plan to sell on
the selected route. Paired slots such as Ring 1 and Ring 2 are separate
choices. Eligibility requires a confirmed full equipment purchase from
the Market and an outgoing item marked owned at zero cost with an exact
marketable catalog tier and no pending reprice. Manual upgrade options,
enhancements, modifications, exchanges, Caphras steps, material purchases
and rewards are outside the preview.

Use the suggested gross sale price for the outgoing item's exact tier in
the selected region, or enter your own gross price. Enter one total
extraction fee for the selected sales. It defaults to zero. Estimated
proceeds use your saved [market tax bonuses](../src/market/SOURCES.md#tax-and-proceeds).

The preview starts with the full plan cost, including unchanged draft
costs. It adds the extraction fee to show the upfront silver needed and
compares that amount with available silver. It also shows eventual
after-tax proceeds and the resulting net cost or surplus. With a 200M
plan total, a 100M gross sale, only a Value Pack, and a 5M fee, the preview
shows 205M upfront, 84.5M in eventual proceeds and a 120.5M net cost.

Resale inputs and estimates are temporary and stay outside route rankings,
route totals, funding and saved draft data. **Apply & fund** uses the full
plan cost before fees and proceeds.

## Quests and one-time rewards

Reward choices record the player's own eligibility assumptions for a
specific draft. Applying a choice consumes that entitlement in that build.
Other local snapshots are independent scenarios. The tool cannot verify
family history in game.

- [Pearl Abyss Hyperboost](https://support.pearlabyss.com/blackdesert_naeu/en-US/Faq/Home/Detail?_faqNo=656)
  identifies the Olvia combat course heart. The [December 17 update](https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962)
  changes the separate challenge to 50 hours and The Magnus Revelations
  and updates the level 61 Blackstar choice. Only one PEN weapon from that
  choice can be used in a route.
- The [Alustin quest FAQ](https://support.pearlabyss.com/blackdesert_naeu/en-US/Faq/Home/Detail?_faqNo=655)
  lists six separate PEN Kharazad quests. The necklace, belt, two earrings
  and two rings each require 10 Essence of Dawn (820979) and 50 Sharp Black
  Crystal Shards (4998). [Olvia requirements](https://senseos.gg/guides/black-desert/bdo-hyperboost-steps/)
  include Your First Steps In. No free enhancement or reward credit is
  applied without confirmation.
- The [October armor mapping](https://senseos.gg/guides/black-desert/bdo-black-shrine/)
  pairs Golden Pig King with the helmet, Apex Changui with the chest,
  Sangoon with gloves and Gumiho with shoes. The 300 AP acceptance
  requirement and the December 17 notice supersede the
  [older FAQ](https://support.pearlabyss.com/blackdesert_naeu/en-US/Faq/Home/Detail?_faqNo=654).
  Complete Calamity 1 or above and claim the relevant Calamity 1 journal.
  Only DR gloves and shoes are eligible.
- After Emma Bartali's Journal, Cliff offers two Distorted Black Stones
  of Origin. Each guarantees one DUO to TRI Slumbering Origin upgrade or
  heats into 1,000 Crons. The separate Silent Crystal quests I through IV
  each require 2,000 monsters, with the next quest opening on Thursday at
  00:00 after the previous clear. They protect TRI to TET against downgrade.
  They do not guarantee success. See the same December update.
- [Family logs](https://www.blackdesertfoundry.com/adventure-logs-overview/)
  supply Igor Bartali, Anniversary and Kzarka points. The
  [December 17 Olvia migration](https://garmoth.com/guides/post/hyperboost-olvia-academy-changes)
  consolidates the old Kamasylvia, O'dyllita and Morning Light points into
  A Gift for the Student, worth two AP and two DP. The full group gives ten
  AP and ten DP. Do not select points already in the base fields.
- [Clorince's exchange](https://garmoth.com/guides/post/ekleta-apeiron-accessories)
  requires Clorince's Experiment and Slumbering Ancient Darkness in Edania.
  It consumes the matching NOV or DEC Kharazad and preserves its reform.
  The corresponding Ekleta is Base or TET respectively. No extra silver
  or materials are listed. Only Base can be exchanged back for NOV.
  [Edana](https://www.blackdesertfoundry.com/edanas-defense-gear-guide/)
  and [Sovereign](https://www.blackdesertfoundry.com/sovereign-weapons-guide/)
  require their own crafting inputs. Those recipes need an explicit
  all-in total if the target is not yet equipped.

## Public reference and coverage

| Garmoth surface reviewed | Gear workflow and coverage |
| --- | --- |
| [Character builder](https://garmoth.com/character/default) and [Character info](https://garmoth.com/character/default/character-info) | Equipment, Arena of Solare, character and fitness, journals, crystals, consumables, skill add-ons, Sovereign reforges, build management and the Stats, Silver and Caps inspector. Coverage follows the local catalogs, verified item tiers and manual values described above. New Build → Lifeskill maps to Life skill gear, with 11 separate loadouts, mastery totals, per-skill crystal and consumable presets, and equipment copying between skills. |
| [Skill passives](https://garmoth.com/character/default/skill-passives) and [treasures](https://garmoth.com/character/default/treasures) | Passive ranks for all 32 classes with level and specialization requirements, guild passives and fame, and per-build treasure checklists. Custom rows cover additional effects. |
| Compare [stats](https://garmoth.com/character/default/compare/stats), [silver](https://garmoth.com/character/default/compare/silver), [PvE damage](https://garmoth.com/character/default/compare/pve-damage) and [PvP damage](https://garmoth.com/character/default/compare/pvp-damage) | Build comparison, cost deltas and combat estimates with explicit inputs. |
| [Brackets](https://garmoth.com/character/default/brackets), [PvE caps](https://garmoth.com/character/default/pve/caps), [Upgrade path](https://garmoth.com/character/default/upgrade-path) and [Screenshot](https://garmoth.com/character/default/screenshot) | Bracket and cap references, individual upgrades, and a PNG or read-only build card. |
| Artifact stats ([combat](https://garmoth.com/artifacts/combat/stats), [life skill](https://garmoth.com/artifacts/lifeskill/stats)), lightstone stats ([combat](https://garmoth.com/artifacts/combat/lightstone/stats), [life skill](https://garmoth.com/artifacts/lifeskill/lightstone/stats)), and recipes ([combat](https://garmoth.com/artifacts/combat/lightstone/sets), [life skill](https://garmoth.com/artifacts/lifeskill/lightstone/sets)) | Artifact and lightstone selection, recipe matching and separate stone and set contributions. |

The public review left signed-in and subscriber-only behavior unverified.
The public grind-data views returned errors during that review. The Gear
PvE and monster cap views use the available reference data and manual
scenario inputs described above.

### Research in the repository

The 2026-12-19 review is recorded in these checked-in sources. The public
coverage limits above apply when reusing the research.

- Equipment and progression use [equipment source notes](equipment-data.md),
  [armor facts](../src/gear/armorFacts.ts), [Solare gear](../src/gear/solare.ts),
  [character rules](../src/gear/character.ts), [class passives](../src/gear/progressClassPassives.ts),
  [journals](../src/gear/progressJournals.ts) and [treasures](../src/gear/progressTreasures.ts).
- Presets and life skills use [crystal, artifact and lightstone data](../src/gear/presetData.ts),
  [consumable facts](../src/gear/gearConsumableFacts.json),
  [add-on skill facts](../src/gear/addonSkillFacts.json) and [life gear data](../src/gear/lifeGearData.ts).
- Comparisons, limits and exports use the [scenario formulas](../src/gear/ComparisonPanel.tsx),
  [bracket and upgrade references](../src/gear/ReferencePanel.tsx),
  [monster caps](../src/gear/monsterCaps.ts) and [share format](../src/gear/exportShare.ts).
  See the [planner source notes](../src/gear/SOURCES.md)
  for quote handoffs and known data gaps.

## Rebuild and validation

After rebuilding the catalog, regenerate the small synchronous backup index
and check the complete identity and quote match from the project root.

```sh
node src/gear/build-index.mjs
node_modules/.bin/tsx --test server/__tests__/gear*.test.ts server/__tests__/equipment-data.test.ts
```

The index retains ID, class, slot, level labels, exact listings and only the
six stored stat fields with Caphras deltas. This keeps the larger reference
tables and enhancement data lazy. The current snapshot is 1,307,455
bytes and the restore index is 352,933 bytes. The Gear tests compare
all 48,063 tier identities and round trip 5,740 exact prices. Old version 1 builds with manual stats
and prices remain valid. New snapshots reject mismatched class, slot, tier,
Caphras, stat and quote identities.

Browser checks used temporary synthetic local builds at widths 320, 390,
981 and 1280 in both themes across the set. Tests covered equip, reform,
cancel, reload, keyboard focus, a populated 16-icon wheel, individual
tiers, expected cost return and grind funding. With EU prices on December
19, an OCT Sovereign upgrade to NOV competed against a single 4.85B heart.
The already Fiery version had no market alternative and carried a complete
464,948,712,039 silver average to the grind proposal. These are sample
observations with the calculator settings used for that run. Prices and
assumptions change.
