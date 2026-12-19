# World boss portraits

Black Desert artwork and screenshots (c) Pearl Abyss Corp. All rights reserved.
Chronically Cronline is an unofficial, noncommercial fan project. Pearl Abyss
does not endorse it. The [Fan Content Guidelines](https://www.tr.playblackdesert.com/en-Us/Policy?policyNo=103)
cover fan sites, screenshots, noncommercial use and identifying unofficial work.
Pearl Abyss retains the rights to the game content.

## Sources

The first 13 portraits come from the April 2025
[official Black Desert Fan Site Kit announcement](https://www.sa.playblackdesert.com/pt-br/News/Detail?countryType=pt-br&groupContentNo=6094).
The paths below are relative to `Black Desert FanSite Kit/7) World Bosses/`
inside the linked archive. Both the folder and the source filename identify each
boss. Rawr-Rawr appears in the [Hunting guide](https://www.sa.playblackdesert.com/pt-BR/Wiki?wikiNo=74).
In section 7, the first screenshot follows the description of Rawr-Rawr in Narcion.

| Boss | Source file | Original pixels | File in `public/bdo/bosses/` | Served pixels |
| --- | --- | --- | --- | --- |
| Bulgasal | `Bulgasal/Bulgasal.png` | 1000x1000 | `bulgasal.webp` | 180x180 |
| Garmoth | `Garmoth/Garmoth(2).png` | 1000x1000 | `garmoth.webp` | 128x128 |
| Golden Pig King | `Golden Pig King/Golden Pig King.png` | 1000x1017 | `golden-pig-king.webp` | 177x180 |
| Karanda | `Karanda/Karanda.png` | 1000x1000 | `karanda.webp` | 140x140 |
| Kutum | `Kutum/Kutum.png` | 2000x1125 | `kutum.webp` | 228x128 |
| Kzarka | `Kzarka/Kzarka.png` | 2000x1111 | `kzarka.webp` | 223x124 |
| Muraka | `Muraka/Muraka.png` | 1000x1000 | `muraka.webp` | 156x156 |
| Nouver | `Nouver/Nouver.png` | 991x796 | `nouver.webp` | 219x176 |
| Offin | `Offin/Offin.png` | 1000x1000 | `offin.webp` | 120x120 |
| Quint | `Quint/Quint.png` | 10000x4000 | `quint.webp` | 328x131 |
| Sangoon | `Sangoon/Sangoon.png` | 1000x1000 | `sangoon.webp` | 160x160 |
| Uturi | `Uturi/Uturi.png` | 1000x1000 | `uturi.webp` | 168x168 |
| Vell | `Vell/Vell.png` | 2000x2475 | `vell.webp` | 187x232 |
| Rawr-Rawr | [Hunting guide screenshot](https://s1.pearlcdn.com/NAEU/Upload/WIKI/bca75a56a4220230320150149338.png) | 1600x824 | `rawr-rawr.webp` | 233x120 |

## Processing

Each schedule WebP contains the full image, proportionally downscaled with ImageMagick,
stripped of metadata and encoded losslessly. To reproduce a file, use its
served height from the table.

```bash
magick "$source" -resize "x$height" -strip -define webp:lossless=true -quality 95 "$target"
```

The Today countdown uses the same originals and filenames in
[`public/bdo/encounters`](../public/bdo/encounters). Only the next group
loads at this larger size. Multiply the height percentage in the component's
frame table by three for the target pixel height. The conversion retains
the entire original, caps the size at the original dimensions and uses
WebP quality 91.

```bash
magick "$source" -resize "x${height}>" -strip -quality 91 "$target"
```

[BossPortrait](../src/components/BossPortrait.tsx) centers each subject in a
circular CSS viewport. Garmoth also represents the world boss tool. An unknown
name or failed image loads as a text initial. The schedule supplies the full name.
