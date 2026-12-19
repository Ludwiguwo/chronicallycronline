# Gear planner reference

Checked 19 December 2026 for PC NA/EU. Console and regional patches may differ.
The [equipment snapshot](../../docs/equipment-data.md) documents the catalog and
the [upgrade comparison](../../docs/gear-decisions.md) records its prices, rewards,
eligibility and cross-tool checks.

- [BDO Atlas brackets](https://bdoatlas.com/brackets/) provides the displayed AP, bonus AP, flat DR and DR rate thresholds. The planner reports zero below the first threshold and leaves bonuses unknown beyond 450 AP or 531 DP. For DR rate past 401 DP, the Atlas table leaves cells blank. The planner uses the 30% plateau from [BDO Foundry](https://www.blackdesertfoundry.com/ap-and-dp-brackets-guide/).
- [Extra AP against monsters](https://orbit-games.com/en/black-desert-en/equipment-bdo-en/gear-bonuses-ap-thresholds/) adds 8 per displayed AP from 310 through 400, then 16 per point from 401 through 450. Each weapon is shown separately. The values describe bracket contributions only. There is no class scaling, zone cap, weapon damage simulation or automatic set effect.
- Legacy presets use the enhancement tables from BDO Database for the Sovereign [longsword](https://bdodb.wiki/items/sovereign-longsword), [greatsword](https://bdodb.wiki/items/sovereign-greatsword) and [shield](https://bdodb.wiki/items/sovereign-shield), [Labreska](https://bdodb.wiki/items/labreskas-helmet), [Fallen God](https://bdodb.wiki/items/fallen-gods-armor), [Dahn](https://bdodb.wiki/items/dahns-gloves) and [Ator](https://bdodb.wiki/items/ators-shoes?level=0). [Kharazad accessory values](https://www.blackdesertfoundry.com/kharazad-accessories-guide/) are from BDO Foundry. Weapons use the listed single AP value. For unmodeled effects, use a custom item or the additional sheet fields.
- The selected class filters equipment and reforms. Only add displayed stats outside the selected slots and family bonuses to the base fields. Lightstones, crystals and custom items use manual net contributions. Custom items bypass catalog compatibility. Crystal conflicts are outside the calculation.
- The budget sums the planned net expense entered for each slot, including any expected resale deduction. Owned items can stay at zero. Time to fund the shortfall uses positive net earnings per hour across saved regional grind sessions. The grind goal link proposes the full total because the grind log has its own opening balance and saved earnings. An empty log can copy available silver into its starting balance after confirmation.
- Up to 30 named snapshots and an autosaved draft per region. Selecting a comparison keeps the draft intact. Loading a copy into the editor keeps the snapshot intact.

[Equipment art](../../docs/gear-grind-art.md) uses category artwork
for Sovereign and verified item or family images for named equipment.
Dimmed previews with plus signs are empty slots. Tier and stat changes
apply to the draft only. When using a full sheet, keep gear empty.
A check before adding the first item to entered sheet values guards
against duplicate contributions. The equipment view links to the spot
filter using the chosen hand's displayed AP and the resulting DP.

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
