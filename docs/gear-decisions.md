# Gear comparisons

Checked 19 December 2026. Stats use the [PC catalog](equipment-data.md),
[brackets](../src/gear/SOURCES.md) and [Spots](../src/grind/SOURCES.md).
Regional prices come from [Arsha](../src/market/SOURCES.md). Availability,
quests and stats on console or another patch can differ. The draft, alternatives
and snapshots are local per region. No account or character import is assumed.

## Selection and prices

The picker uses the catalog's actual class, slots, level labels and raw levels.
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
Artifact pairs count both items. Activated alchemy buffs, set effects,
reforge stones, species modifiers, lightstones and crystals need personal
judgment or manual input. Unlisted subjects use [approved Pearl Abyss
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
