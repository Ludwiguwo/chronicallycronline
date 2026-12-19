# Equipment and zone loot artwork

Checked Dec 19, 2026. Original Pearl Abyss files saved unchanged for
local use. The [fan-site conditions](artwork.md) apply throughout.
No external database graphics are used. Missing equipment images use a
neutral package glyph with the accessible slot name and selected editor
label. The five manual slots have functional symbols only. Missing loot
uses the item name and a neutral missing-image symbol.

## Equipment

[Official Hyper Boost](https://blackdesert.pearlabyss.com/Asia/en-US/Intro/hyperboost)
identifies the three Sovereign weapon categories by image title. These
are class-independent category icons. The selected presets use the
[gear stat sources](../src/gear/SOURCES.md). The [official Kharazad table](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=328)
identifies the four accessories. The armor IDs match the EU market
catalog. Files are in `public/bdo/gear/`.

| Subject | Preset ID | Source |
| --- | --- | --- |
| Sovereign main weapon | 747201 | [new_step_1_item_1.webp](https://static.pearlcdn.com/asset/static/global/img/landing/hyperboost/new_step_1_item_1.webp) |
| Sovereign awakening weapon | 747401 | [new_step_1_item_2.webp](https://static.pearlcdn.com/asset/static/global/img/landing/hyperboost/new_step_1_item_2.webp) |
| Sovereign sub-weapon | 930001 | [new_step_1_item_3.webp](https://static.pearlcdn.com/asset/static/global/img/landing/hyperboost/new_step_1_item_3.webp) |
| Kharazad Necklace | 11697 | [11697.png](https://s1.pearlcdn.com/NAEU/Upload/WIKI/029fef81c8620241104145656157.png) |
| Kharazad Belt | 12294 | [12294.png](https://s1.pearlcdn.com/NAEU/Upload/WIKI/23f94bb146820241104145705753.png) |
| Kharazad Ring | 12140 | [12140.png](https://s1.pearlcdn.com/NAEU/Upload/WIKI/91fa253348920241104145713051.png) |
| Kharazad Earring | 11894 | [11894.png](https://s1.pearlcdn.com/NAEU/Upload/WIKI/1739e81d6d820241104145720135.png) |
| Labreska's Helmet | 719897 | [719897.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719897.png) |
| Fallen God's Armor | 719898 | [719898.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719898.png) |
| Dahn's Gloves | 719899 | [719899.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719899.png) |
| Ator's Shoes | 719900 | [719900.png](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/719900.png) |

## Featured loot

The [lootNames register](../src/grind/rates.ts) maps each subject to
its numeric market ID. Each corresponding `public/bdo/grind/{id}.png`
is the unchanged original from
`https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/{id}.png`.
For example, the [Shard of the Furious Night](https://s1.pearlcdn.com/NAEU/TradeMarket/Common/img/BDO/item/8145.png)
appears for Orc Camp. The [zone references](../src/grind/SOURCES.md) supply
drop associations. Names and IDs were cross-checked against the
[Arsha EU catalog](https://api.arsha.io/v2/eu/market?lang=en) before fetching
each Pearl Abyss icon. This selection favors recognizable drops and omits
vendor items unavailable on the market CDN. Additional market drops
use the same source directly by item ID. Manual entries without an ID
retain a plain text label.
