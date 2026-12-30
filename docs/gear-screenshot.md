# Screenshot it

Open `/character/default/screenshot` in the [gear planner](gear.md). Use **Build** or the arrow buttons to select a saved build. The preview updates as you change the selection. **Take Screenshot** opens the PNG and copies it on browsers that support image clipboard writes. If copying is blocked, use **Download PNG** in the dialog or save the preview image.

| Option           | What the image includes                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------- |
| Name             | Character name and level. A blank character name appears as **User**.                                           |
| Gear             | Class emblem, equipment wheel, AP, AAP, DP and gear score.                                                      |
| Additional Stats | Accuracy, critical hit damage, melee, ranged and magic evasion and damage reduction, and four resistances.      |
| Consumables      | Enabled session effects. Effects with no matching artwork appear by name.                                       |
| Silver           | Estimated total from Compare, including planned materials and saved overrides. Consumable shopping is excluded. |
| Gear Details     | Equipped items with enhancements, accessory reforms, reforge stones and active lightstones.                     |
| Crystals         | The entire planned preset, grouped by item code with duplicate counts and grade colors.                         |

**Gear Details** and **Crystals** work independently of **Gear**. The first column holds the other options. A selection with no visible content disables capture. The list includes locked crystals. A note below the switches shows the inactive count. Only active crystals contribute to the displayed stats. Changing these switches affects the image only. For example, hiding Consumables leaves the build's active buffs in its stat calculations.

## Lifeskill and sockets

A Lifeskill build adds a skill picker and a list of mastery rows. The checklist shows up to 24 nonzero values in descending order. Bartering uses its own mastery and EXP bonuses. The first five start selected. The image follows selection order and keeps your choices for each build while you move around the planner. Change the skill to preview its clothing, tools, artifacts and sockets together with shared accessories, Life EXP and bonuses. This leaves the saved active skill unchanged. The combat crystal switch is hidden for Lifeskill builds.

**Gear Details** preserves socket positions, including a gap between reforge stones and a partially filled Arena of Solare item. The wheel shows Caphras levels at the lower left, red markers for reforges and Arena crystals, and blue markers for lightstones. Planned lightstones appear next to empty artifact slots. Only attached lightstones appear in Gear Details. The reformed accessory name and sprite already identify its cup. The list places artifacts before accessories. Books and outfits appear on the wheel. The other three outfit positions mirror the equipped outfit, and the same treatment applies to Lifeskill clothing. These copies add no bonuses or cost. The image scales down for unusually long lists to stay within the canvas size limit.

## Privacy and reliability

All sections start enabled. To leave your character name or total value out of the image, turn off **Name** or **Silver** before copying. The [screenshot controls](../src/features/gear/ScreenshotPage.tsx) keep those choices across combat and Lifeskill builds until you leave the page. The [image data](../src/features/gear/screenshot.ts) excludes build names, notes, build IDs, account fields, free-form custom item names, inventory counts and itemized prices. Silver requests regional quotes by item ID only while enabled. Missing prices produce a **Known subtotal** or **Unpriced**. A deliberate zero remains a valid value.

The [renderer](../src/features/gear/screenshotCanvas.ts) draws the selected data and planner artwork locally on a canvas. No screen capture permission, screenshot upload or public link is involved. The preview, clipboard and download use the same PNG bytes. The filename is always `gear-screenshot.png`. Changing the preview releases its previous object URL. Artwork that fails to load can be retried. Unmapped pieces keep their catalog labels in Gear Details and have no substitute illustration.

The separate **Share → Build image** action keeps its existing [build card](../src/features/gear/imageCard.ts) format, including the build name and a filename based on it.

## Reference and verification

The signed-out [public page](https://garmoth.com/character/default/screenshot) was checked in T3 Preview on 29–30 December 2026. Its desktop layout had a dashed screenshot area, a 320 px options panel, a build selector and seven switches. The class emblem followed the build. No additional artwork picker was visible. Switching twice between combat and Lifeskill preserved the hidden Name, Additional Stats and Silver choices. Returning from Character Info reset all seven switches. The local version uses the planner's calculated values even where the signed-out reference showed zeroes.

At full size the card uses a 399 px gear column with 22 slots around a 340 px ring, a 12 px gap and 384 px of details. The standard PNG is drawn at twice that resolution. Its width is 1,590 px with both columns, 798 px for gear alone or 768 px for details alone. Height follows the selected rows. The compact gear-only image is 798 × 972 px. Narrow screens stack the preview columns while retaining the same export dimensions.

Run the focused checks from the repository root with its Node runtime available.

```sh
export PATH="$PWD/.runtime/bin:$PATH"
node --test tests/gear-screenshot*.test.mjs
node --test --test-name-pattern='PNG download' tests/gear-render.test.mjs
```

The [model tests](../tests/gear-screenshot.test.mjs) cover all 128 switch combinations and compare art and stats with planner data. The [browser tests](../tests/gear-screenshot-browser.test.mjs) use Playwright Chromium when installed, local request fixtures, a real canvas encoder and a simulated clipboard. They check responsive sizes, PNG contents, recovery from missing art or a failed encoder, and downloading when clipboard access is denied.
