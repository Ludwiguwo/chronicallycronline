# Lifeskill gear builder

Open [Gear Builder](http://localhost:5173/character/default), choose **Create New Build**, then **Lifeskill**. Pick a skill above the wheel. The builder opens its armor slot and remembers the chosen skill in that build. On a narrow display use **Gear**, **Edit** and **Stats** to move between the wheel, the picker and the results.

## What changes with the skill

| Scope | Equipment and effects |
|---|---|
| All skills in this build | Necklace, belt, two earrings, two rings, alchemy stone, book, Evergreen Orb, crystals and consumables |
| One skill | Clothing, back and outfit pieces, two artifacts, their four lightstones, the applicable knot and the tools for that skill |
| Character | Skill grades and levels, manual bonuses, guild fame and other family progress |

Use the [character settings](http://localhost:5173/character/default/character-info) to establish the rank for each of the eleven skills. Hover an enhancement stage to preview the change. Click to equip it. Changing an item keeps the prior enhancement up to the new item's highest stage. Hover a replacement to compare set thresholds before making the change.

**Clone** copies the selected item and enhancement to the Lifeskill builds you check. An artifact also copies the two sockets on its own side. A copy leaves the destination's selected skill and other slots untouched. Back up or share a full build to preserve all the skill loadouts together.

## Sockets and set effects

Select an artifact on either side of the wheel. Pick individual stones or open **Pick Set**. The builder previews the complete selection, including its set bonus. Only stones on an equipped artifact count toward the active effects. Right-clicking an artifact on the wheel preserves its planned sockets. The removal button beside the item clears that side's two stones. Right-click a stone to remove just that one.

The [builder catalog](../src/features/gear/builderLightstones.ts) offers 85 lightstones. The set picker lists 82 Lifeskill and 83 combat recipes. The Lifeskill recipes have no amplified versions. Mark favorites with the star or the set name. The **Including Lightstone Effects** switch distinguishes the recipe bonus from the total including its ingredients.

Every two matching Loggia, Geranoa, Manos or Preonne accessories unlock another Life EXP threshold. The individual bonuses are 2%, 3.5%, 5% and 5% respectively. The six Gathering tools keep separate tool mastery. Their gathering item drop bonuses only count once because only one tool is used at a time.

## Reading the results

- **Stats** shows the active skill and shared effects. Open any of the eight [mastery tables](gear-rail.md) to see the bracket for that skill with its own tools and clothing. The active skill stays selected.
- **Builds** lists mastery scores for skills with equipment, highest first. Shared gear alone does not add a skill badge. Bartering has EXP and no mastery score.
- **Silver** values shared equipment once and includes the items for every skill. Prices depend on the selected region, enhancement stage and any manual overrides. An unlisted item can have confirmed art and effects without an available market quotation.
- **Compare Stats**, **Compare Silver** and [Screenshot it](gear-screenshot.md) use the chosen build and skill. The image controls can show selected mastery rows, skill EXP, individual pieces, sockets, presets and their valuations. Combat upgrade routes and Node War caps require a combat build.

The separate [Life gear utility](http://localhost:5173/character/default/life-gear) supports the Evergreen Orb plan, knots, manually entered values and older skill pairs. A matching builder item takes precedence over the same manually entered tool. Changing the selected skill for a preview does not rewrite the other loadouts.

## Verification and sources

The [public guest builder](https://garmoth.com/character/default) was inspected in T3 Preview on 29 December 2026 UTC. The [slot catalog](../src/features/gear/lifeBuilderItems.ts) records the names, stage effects, artwork, available skills and sort order observed for 235 choices and 1,850 item stages. [Model tests](../tests/gear-lifebuilder.test.mjs) cover the items, sockets and saved forms. [Browser tests](../tests/gear-lifebuilder-browser.test.mjs) cover stage previews, tooltips, cloning, switching skills, artifact removal, presets and reloads.

The [September 3 update](https://www.naeu.playblackdesert.com/en-US/News/Detail?groupContentNo=10550&countryType=en-US) describes the Evergreen Orb and knots. The [artifact guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=250) and [combination guide](https://www.naeu.playblackdesert.com/en-US/Wiki?wikiNo=246) provide separate reference values. The builder follows the observed choices where they differ. For example, the individual skill EXP stones give 3%, and three skill-specific mastery recipes grant 25 mastery. The standalone catalog's **Guide values** switch is available for comparison.
