# Black Desert artwork register

Checked 19 December 2026. Chronically Cronline is an independent,
noncommercial fan site. Pearl Abyss does not create or endorse it.
Black Desert is a trademark of Pearl Abyss Corp. Game imagery and icons
are copyright Pearl Abyss Corp. All rights reserved.

## Backgrounds

Both images come from the [17 April 2025 official Fan Site Kit announcement](https://www.sa.playblackdesert.com/pt-br/News/Detail?countryType=pt-br&groupContentNo=6094).
The table gives the exact file inside the kit. Each local JPEG is a byte-for-byte
copy of the 1920 x 1280 original. The website uses CSS for positioning,
responsive framing and a dark contrast layer under the text. If a file
cannot load, the text and actions remain on a dark background.

| Placement | Local file | Official kit path |
| --- | --- | --- |
| Horse training | [Fiery horse](../public/bdo/ember-steed.jpg) | `Black Desert FanSite Kit/1) Background Image, Illustration/1.jpg` |
| Next spawn | [City at sunset](../public/bdo/sunset-city.jpg) | `Black Desert FanSite Kit/1) Background Image, Illustration/25.jpg` |

## Portraits and icons

- [World bosses](boss-art.md) lists all 14 subjects, their official kit
  paths or screenshot URL, dimensions and thumbnail processing. Garmoth
  appears in the boss timer heading and its favorite. The schedule shows
  each boss's own portrait and name.
- [Tool icons](tool-art.md) lists the other tool headings and favorites
  with direct Pearl Abyss image URLs and item names. The original PNGs are
  served locally. Missing images fall back to a functional icon or a boss
  initial beside the full text label.
- [Event thumbnails](event-art.md) identify each official publisher notice
  and original image. [Calendar sources](../src/calendar/SOURCES.md) list
  the daily and weekly activity icons.
- [Gear and monster zones](gear-grind-art.md) and [enhancement, costumes
  and Caphras](enhance-art.md) record the item choices and featured drops.
- [Grind supplies](grind-supplies.md) records the source icons for food, draughts,
  elixirs, perfumes, camp and villa buffs and potions.
- [Economy and crafting](economy-art.md), [workers and energy](life-art.md)
  and [training and barter](life-ride-sail.md) list their UI icons.
- Market results, outfits and recipe ingredients use the active item's
  numeric ID. [The shared address function](../shared/itemIcon.ts) maps it
  to the official NA/EU Central Market CDN. For example, item 721003 uses
  [this Caphras Stone icon](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/721003.png).
  The URL pattern is
  `https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/{id}.png`.
  The browser requests these images directly with the referrer suppressed.
  Their availability depends on Pearl Abyss. The item name and values remain
  usable with a neutral missing-image indicator if the request fails.

The brand and favicon are text. Lucide symbols serve as controls and
navigation. No game or publisher logo represents this project.

## Drop buff icons

The shared Grind log and Spots picker uses the verified
[collection gauge, Agris and scroll icons](gear-grind-art.md) and the
[campsite shop artwork](grind-supplies.md). These additional 44 x 44 PNGs
are unmodified Pearl Abyss originals. All choices retain text labels.

| Local file | Official identification | Original |
| --- | --- | --- |
| [fortuna.png](../public/bdo/supplies/fortuna.png) | [Blessing of Fortuna](https://blackdesert.pearlabyss.com/Asia/en-US/News/Notice/Detail?_boardNo=6144), middle icon and second skill in the guild skill table. Identifies the group, with the variant in text. | [PNG](https://s1.pearlcdn.com/KR/Upload/News/25058ae0f3e20240223142132389.png) |
| [dellus.png](../public/bdo/supplies/dellus.png) | [Dellus shop](https://www.sa.playblackdesert.com/es-Mx/News/Detail?countryType=es-Mx&groupContentNo=8932), the 60-minute +50% drop rate scroll above the usual cap. This page identifies the art only. Availability follows the regional event windows. | [PNG](https://static.pearlcdn.com/files/portal/bdo_kr/news/2026/11/17/5d930722ea320261117164411797.png) |

## Conditions for reuse

Follow the [Pearl Abyss Fan Content Guidelines](https://account.pearlabyss.com/en-US/Policy/Policy?_policyNo=42)
and the [Fan Site Kit usage notice](https://blackdesert.pearlabyss.com/Console/en-US/News/Notice/Detail?_boardNo=10729).
Keep this use noncommercial, clearly unofficial and appropriate for the game
audience. Keep copyright and trademark information on each page. Leave logos
and trademarks unchanged. Share the official GM announcement when pointing
readers to the kit. Do not redistribute the archive or treat this register
as a license to reuse game assets in other products.

The game screenshots and selected in-game item icons outside the kit are
used as fan content under the general guidelines. Pearl Abyss does not
provide an individual license for each CDN URL. Review current terms before
changing the site's purpose or adding assets.
