# Outfit extraction estimates

Market, Outfits and the Cron calculator use [the same piece values and set rules](../shared/extraction.ts).
These are estimates for complete, extractable Pearl outfits. Check the
Blacksmith's extraction preview for the actual items before consuming them.
Extraction destroys the pieces and gives either Cron Stones or Valks' Cry.

## What the estimates include

[Pearl Abyss's extraction table](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=6526),
[BDO Foundry](https://www.blackdesertfoundry.com/cron-stone-cost-list/) and
[BDO Atlas](https://bdoatlas.com/enhancement/cron-stones/) agree on the
individual piece values. Foundry lists Premium and Classic totals and the
3,000,000 silver vendor benchmark. Atlas also groups Succession with Classic.
The calculator derives Awakening and armor-only totals from their pieces.

| Complete set | Components | Crons | Valks' Cry | Example contents |
| --- | --- | ---: | ---: | --- |
| Standard armor | Helmet 108, armor 261, gloves 87, shoes 87 | 543 | 181 | [Karmic Blaze Outfit Set](https://bdocodex.com/us/item/617427/) |
| Awakening | Standard armor and awakening weapon 192 | 735 | 245 | [Karmic Blaze Awakening Set](https://bdocodex.com/us/item/617426/) |
| Classic or Succession | Standard armor, main weapon 162 and sub-weapon 96 | 801 | 267 | [Mueburus Classic Set](https://bdocodex.com/us/item/601001/) |
| Premium | Classic and awakening weapon 192 | 993 | 331 | [Sanguine Petal Premium Set](https://bdocodex.com/us/item/551061/) |

## Where to check the contents

- Explicit set names use the corresponding complete-set estimate. Market
  prices and subcategories cannot establish the number of pieces. Market
  and Outfits fetch English names across regions. New or renamed listings
  may require manual verification.
- Class-dependent boxes assume the player opens a complete set. The
  [Succession Classic Box](https://bdocodex.com/us/item/45881/) contains
  class-specific Classic sets. Three event boxes have the same treatment
  when both ID and name match, [44979](https://bdocodex.com/us/item/44979/),
  [45820](https://bdocodex.com/us/item/45820/) and
  [45885](https://bdocodex.com/us/item/45885/). Check the receiving class.
  Other event boxes need confirmation.
- Generic "Outfit Set" and "Outfit Box" labels leave the yield open. For
  example, Marine Romance lists four armor pieces for
  [Warrior](https://bdocodex.com/us/item/21313/) and only three for
  [Ranger](https://bdocodex.com/us/item/21314/). Verified four-piece
  exceptions require matching ID and name for Warrior Marine Romance,
  [Lahn Garnet Marniera](https://bdocodex.com/us/item/551162/) and Wukong
  Karmic Blaze.
- [Glorious Shudad](https://bdocodex.com/us/item/590466/) and
  [Kharoxia](https://bdocodex.com/us/item/601219/) list fewer separate
  pieces than the complete-set table. Some [armor spans several slots](https://bdodb.wiki/items/witch-glorious-shudad-armor).
  The guides do not establish the yield for each combined piece. These
  variants, special bundles, Lifeguard, All Howls' Eve and Badakka require
  the player to check and confirm the pieces or total.

## Coverage check

On 2026-12-19, all 1,671 EU outfit tracker IDs matched names in the
[Arsha EU catalog](https://api.arsha.io/v2/eu/market?lang=en) of 11,697 items.
The rules recognized all 1,671 sets and no other catalog items. Of these,
744 received a complete-set estimate and 927 needed confirmation. This
checks listing recognition and selected box descriptions. It does not
verify every in-game yield, class, platform or region.

Each read of the stored market rows applies the current rules. Unknown
yield is represented by `stones: null` in the shared classifier and zero
for both numeric yield fields in the Outfits API. Silver per Cron and
both savings fields remain null until a yield is known. Trading activity,
availability and expected fill time remain available independently.
