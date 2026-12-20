# Gear planner reference

Checked 19 December 2026 for PC NA/EU. Console and regional patches may differ.
The [equipment snapshot](../../docs/equipment-data.md) documents the catalog and
the [upgrade comparison](../../docs/gear-decisions.md) records its prices, rewards,
eligibility and cross-tool checks.

- [BDO Atlas brackets](https://bdoatlas.com/brackets/) provides the displayed AP, bonus AP, flat DR and DR rate thresholds. The planner reports zero below the first threshold and leaves bonuses unknown beyond 450 AP or 531 DP. For DR rate past 401 DP, the Atlas table leaves cells blank. The planner uses the 30% plateau from [BDO Foundry](https://www.blackdesertfoundry.com/ap-and-dp-brackets-guide/).
- [Extra AP against monsters](https://orbit-games.com/en/black-desert-en/equipment-bdo-en/gear-bonuses-ap-thresholds/) adds 8 per displayed AP from 310 through 400, then 16 per point from 401 through 450. Each weapon is shown separately. The bracket values describe bracket contributions only. See the combat estimates and cap references for their separate assumptions.
- Legacy presets use the enhancement tables from BDO Database for the Sovereign [longsword](https://bdodb.wiki/items/sovereign-longsword), [greatsword](https://bdodb.wiki/items/sovereign-greatsword) and [shield](https://bdodb.wiki/items/sovereign-shield), [Labreska](https://bdodb.wiki/items/labreskas-helmet), [Fallen God](https://bdodb.wiki/items/fallen-gods-armor), [Dahn](https://bdodb.wiki/items/dahns-gloves) and [Ator](https://bdodb.wiki/items/ators-shoes?level=0). [Kharazad accessory values](https://www.blackdesertfoundry.com/kharazad-accessories-guide/) are from BDO Foundry. Weapons use the listed single AP value. For unmodeled effects, use a custom item or the additional sheet fields.
- Character sheet baseline and verified weapon range flooring: sheet totals start at 1/1/1 with +1 DP at level 56 and +1 AP/AAP at level 60 (2/2/2 naked at level 60; 12/12/12 with all journals), while manual base sheet fields supersede the automatic baseline. Verified sheet calculation is separate from stored catalog values (stored pieces are never mutated); matching verified series floor half-point midpoints during sheet calculation with explicit range entries taking precedence, while Shai Sol, manual, unverified and distinct-stat entries keep their stored values without inferring missing ranges. Covered 15 verified weapon families (11 tiers for Sovereign, 26 tiers for Tuvala, 21 tiers for Kzarka, Dandelion, Blackstar, Kutum and Nouver): Sovereign main `raw−4/+3` (floor `raw−1`), Sovereign awakening `raw−6/+5` (floor `raw−1`), Sovereign off-hand `raw−1/+1`; Blackstar main `raw−3/+3`, Kzarka/Tuvala main `raw−2/+2`; Dandelion/Tuvala awakening `raw−5/+4` (floor `raw−1`), Blackstar awakening `raw−6/+5` (floor `raw−1`); Kutum/Nouver/Blackstar/Tuvala off-hand `raw−1/+1`. Confirmed level 60 all-journals checks: OCT Fiery Sovereign main (149–156 → 152 vs. catalog 153), HEX Fiery Sovereign awakening (143–154 → 148 vs. catalog 149) and OCT Fiery Sovereign Shield (55–57 → 56) with TRI/TET/TET/TRI Edana, Ekleta accessories and Exalted Vell's Heart yield 393/389/470 (GS 861, up from 392/388/468 GS 858); +8 Kzarka (43–47 → 45) gives 286 AP, PEN Kzarka (122–126 → 124) gives 365 AP, PEN Blackstar main (131–137 → 134) gives 375 AP, PEN Dandelion (122–131 → 126 vs. catalog 127) gives 367 AAP, and PEN Blackstar awakening (131–142 → 136 vs. catalog 137) gives 377 AAP.
- The selected class filters equipment and reforms. Only add displayed stats outside the selected slots and family bonuses to the base fields. The legacy Lightstone set and Crystal preset slots use manual net contributions. Custom items bypass catalog compatibility.
- The budget sums the planned expense entered for each slot. Owned items can stay at zero. Time to fund the shortfall uses positive net earnings per hour across saved regional grind sessions. The grind goal link proposes the full total because the grind log has its own opening balance and saved earnings. An empty log can copy available silver into its starting balance after confirmation.
- Up to 30 named snapshots and an autosaved draft per region. Selecting a comparison keeps the draft intact. Loading a copy into the editor keeps the snapshot intact.

[Equipment art](../../docs/gear-grind-art.md) uses category artwork
for Sovereign and verified item or family images for named equipment.
Dimmed previews with plus signs are empty slots. Tier and stat changes
apply to the draft only. When using a full sheet, keep gear empty.
A check before adding the first item to entered sheet values guards
against duplicate contributions. The equipment view links to the spot
filter using the chosen hand's displayed AP and the resulting DP.

## Workspace coverage

The [Gear workspace guide](../../docs/gear-decisions.md#gear-workspace)
covers build snapshots, character inputs, equipment, progression, presets
and export. Known catalog and progress effects contribute to the Inspector.
Manual effects fill gaps in the item and character data. Enter each bonus
once. See [progress and presets](../../docs/gear-decisions.md#progress-and-presets)
for journal migration, passive ranks, supported socket counts and buff
cost assumptions. The individual editors link to their available sources.
The [armor facts](armorFacts.ts) record verified non-Caphras enhancement
states for 10 endgame armor IDs. Active Boss Gear and Dead God’s Armor
thresholds contribute to tracked effects in Gear. Supplemental values are
partial where base stats or equipment details are unavailable.
The [Life skill gear guide](../../docs/gear-decisions.md#life-skill-gear)
covers rank-based mastery, separate per-skill loadouts and manual prices.
See [Life gear data](lifeGearData.ts) for the item families and modeled
stat curves.

Crystal catalog provenance and icons: [crystalIcons.ts](crystalIcons.ts)
maps 144 of 185 entries in [presetData.ts](presetData.ts) to local
official Pearl Abyss PNGs (140 Central Market IDs plus 4 Wandering Origin
release icons; see [crystal artwork](../../docs/gear-grind-art.md#crystals)).
The [August 13, 2026 official update](https://www.sa.playblackdesert.com/pt-BR/News/Detail?countryType=pt-BR&groupContentNo=8438)
(cross-checked against [Edania Part 2](https://garmoth.com/guides/post/edania-part-2))
confirms unmarketable Wandering Origin Crystal stats (90/120/150/180
Edania AP, +20 Monster DR, Edania group max 1) and Fused Crystal of
Decimation (+10 Monster AP, +1.5% Back Attack, shared Decimation group
max 2). The [December 17, 2026 NA/EU update](https://www.naeu.playblackdesert.com/en-US/News/Detail?countryType=en-US&groupContentNo=10989)
confirms the two quest crystal sockets now come from Cliff's Olvia Academy
Lv. 60 Gift for the Student (two Vials of Battle Fortune, separate from
awakening unlocks), the one-per-family Outer Edania "Last Ten" quests for
Dusky Ruin material (10 held → 90 rewarded by AP tier), and Jade Starlight
Forest drop additions for Stalwart Fortitude, Dogged Patience and
Unyielding Spirit.

The [combat scenarios](../../docs/gear-decisions.md#comparing-builds-and-combat-scenarios)
use explicit inputs and expose their formulas. The PvP hit-rate calculation
uses full entered accuracy and evasion, with an optional hit-rate override.
The Inspector’s Tier 1, Tier 2 and Siege comparisons use tracked build values.
The [monster cap reference](https://garmoth.com/grind-tracker/monster-ap-caps)
covers 93 listed zones across 114 PC zones (including Centaurus Herd at 312 /
70% and Dehkia Roud Sulfur Mine at 1,130), preserving PC patch overrides from
[December 17 patch data](https://bdx.gg/patches/2026-12-17) and
[spot patch notes](https://garmoth.com/patch-notes/spots/200). Each listed
entry records its first full-rate AP point, upper cap and above-cap retention
percentage (mostly 5%, with some zones at 30%, 60% or 70%). Spot sheet
recommendations are separate from total AP caps, and unlisted zones remain
unknown rather than uncapped. Gear Caps compares tracked monster AP from the
selected build and hand with an optional manual override. In PvE comparison,
cap retention is an editable scenario assumption applied before species damage
and separate manual target DR (referencing the
[combat system overhaul](https://garmoth.com/guides/post/combat-system-overhaul)):
at Honglim Base (1–834 at 2%, 835–1,080 at 100%, >1,080 at 5%), 1,108 total
monster AP gives 1,081.4 upper-only and 264.08 across both bands.

## Resale preview

The selected route in **Find upgrades** can preview resale for eligible
replacements. Opt in by slot and use the exact regional tier price or
enter a gross price. The preview uses saved market tax bonuses and a
single extraction fee, which defaults to zero. It checks available silver
against the full plan cost, including unchanged draft costs, plus the fee.
**Apply & fund** uses the plan cost before fees and proceeds.
See [resale eligibility and an example](../../docs/gear-decisions.md#resale-preview).

## Quote handoff

The exact catalog tiers and four legacy armor presets use the [regional market](../market/SOURCES.md).
On December 19, 2026 the EU Arsha responses for IDs 719897 through 719900
identified the helmet, chest, gloves and boots. Base through PEN use listing
IDs 0 through 5. Both tools check the region, slot, draft revision, item and
tier before offering a price. Browsing other listings keeps a link back to
the requested tier. For custom names without a verified mapping, check the
listing yourself before confirming the price.

Changing the name or tier of a Market-priced piece removes that quote.
The total, comparison cost, shortfall, time estimate and grind goal wait for
a replacement price or an explicit owned zero. Editing the cost directly
sets a manual amount. Older plans have no source information, so their
existing amounts stay editable as manual costs.

New selections open [Enhancement and Crons](../enhance/SOURCES.md) by
ID, raw target level and region. Legacy Sovereign and Kharazad necklace
links still use their original names. All slot costs remain editable.
