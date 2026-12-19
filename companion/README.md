# Cronline Loot

A local desktop companion for the Chronically Cronline grind log. It reads
new rows in **one visible English item feed** and lets you check the counts
before saving a file. The website handles market prices, costs and history.

These are unsigned local review builds. The [Black Desert PC EULA](https://store.steampowered.com/eula/582660_eula_0)
restricts unauthorized software. No approval or assurance against penalties
has been obtained. Review the applicable terms before using any companion.
You can enter a run manually on the website without this app.

## Run a session

1. Extract the entire folder and open `cronline-loot.exe` on Windows or
   `./cronline-loot` on Linux. Pick the PC region and grind spot.
2. Select **Choose source**. Prefer the game window. A display can also
   show other apps. On Wayland, choose in the system screen-sharing portal.
   A live preview begins only after selection. Cancel releases the source.
3. Drag a rectangle around all the item names and counts in **Your Item Log**.
   Include room for longer names. Exclude icons, buff timers, general chat and
   **Your Rare Item Log**. A second feed can repeat the same pickup. As an
   alternative, use an isolated item-only **System** feed, from the item name
   through the final period, e.g. `Cron Stone].` or `Cron Stone] x4.`. Exclude
   the prefix and item icon. Keep the log at the newest rows, newest at bottom.
   Use the arrow keys to move the box, Shift to resize or Ctrl for 10 pixels.
4. **Test crop** while complete lines are visible. Check the names and numbers.
   If necessary, tighten the box or improve contrast. **Start anyway** allows
   an empty feed, with no assurance of a readable crop. **Start session** ignores
   existing lines and counts subsequent pickups. Watch for **Capture on**.
5. **Pause** releases capture and freezes elapsed time. Resume by selecting
   the source again. The last crop is suggested for an equal-size source.
   Check it before restarting. Resume ignores everything currently visible.
   Restore a minimized, black or lost source and verify any missed loot.
6. Let the last drops appear in the tally, then **Stop**. Review uncertain
   rows, edit or remove mistakes and add rare-only or missed items. Matching
   primary vendor loot is marked as trash for the selected spot. Check that
   assignment. Trash silver/h uses only that quantity and the site's PC vendor
   reference. No market items, discounts or costs enter the rate.
7. **Export JSON** opens a local save dialog. In the website's grind log,
   choose the same region and **Import loot**, check prices and use the file
   as a draft. Add missing prices and expenses before saving to history.
   **New session** clears the current tally after confirmation.

## Boundaries and recovery

- The OS supplies a silent video stream to the preview. Only pixels inside
  the selected rectangle go to a local [Tesseract.js](https://github.com/naptha/tesseract.js/blob/master/docs/local-installation.md)
  worker with bundled English data. No screenshots, videos or source titles
  are saved. The app has no server, accounts, telemetry, upload, game file
  access, game memory access, hooks, traffic inspection or input automation.
  Official reference links open in your default browser only when clicked.
- Local app storage retains one draft, including parsed names, uncertain
  counts, spot, region and active time, plus theme and crop coordinates.
  Reopening never resumes capture. An interruption may lose the time since
  the last checkpoint (normally at most 10 seconds) and any in-flight read.
  Export before switching computers or clearing the profile.
- The crop must be 100 to 1,400 pixels wide, 18 to 1,000 high and at most
  700,000 pixels. The reader samples at most twice a second, skips identical
  pixels and keeps a short ordered window of rows. An extra identical row
  counts as a new pickup. A brief blank or fade preserves overlap. Two
  visually identical full feeds cannot prove a new drop. Bursts replacing
  the whole feed, scrolling back, occlusion, incomplete lines, name changes
  and recognition mistakes can add or miss drops. Review against inventory.
- Only a complete System single ending in `].` implies one. Ambiguous
  multipliers and low confidence reads stay out of the totals until checked.
  Unrecognizable lines can be missed entirely. With 100 pending reads or
  100 distinct entries, capture pauses for review. The run stops at 24 hours.
- The UTF-8 `chronically-cronline/loot-v1` file carries PC region, built-in
  spot ID, duration in milliseconds, one trash quantity and up to 30 drops.
  Each trimmed name is 1 to 80 characters. Quantities are positive whole
  numbers up to 1,000,000, or zero for absent trash. Only exact known names
  get IDs. No crop, prices, confidence or raw OCR are exported. The app
  refuses invalid totals and duplicates without trimming the list.

## Develop and package

Use Node.js 22.12 or newer and npm in this repository. Run from `companion/`.
Install and initial Electron downloads need network access. The packaged app
includes its runtime, data and OCR model.

```sh
npm ci
npm test
npm start
```

After installation, `start.cmd` and `./start.sh` are source launch shortcuts.
The install preparation step and packaging run `npm run catalog`. This
reads the site's [spots](../src/grind/spots.ts), [loot names](../src/grind/rates.ts),
[vendor items](../src/grind/lootImport.ts), [regions](../shared/types.ts),
text monogram and [official item icons](../docs/gear-grind-art.md) into the
ignored `data/` directory. Run it again after changing the reference tables.
See the [reference notes](../src/grind/SOURCES.md) for dates and exceptions.
No root npm installation, website process or runtime website files are required.

```sh
npm run package
```

This produces complete `build/Cronline Loot-linux-x64/` and
`build/Cronline Loot-win32-x64/` directories. An optional output directory
can follow `npm run package --`. Keep the resources and licenses beside the
executable. Linux needs a graphical desktop with the usual Electron libraries
and sandbox support. X11 enumerates windows and displays without thumbnails.
Wayland needs PipeWire and a working desktop portal.
See [Electron desktop capture](https://www.electronjs.org/docs/latest/api/desktop-capturer).

## Reproduce the checks

`npm test` exercises OCR on rendered pixels at several scales, one-feed
isolation, sequence replay, recovery and exports through the actual website
reader. For an end-to-end Linux check, put Xvfb, xauth and Fluxbox on PATH.

```sh
npm run smoke
npm run smoke -- "build/Cronline Loot-linux-x64/cronline-loot"
```

The smoke test creates a private X display, synthetic window and temporary
profile. It simulates a permission denial, then uses real window enumeration,
media capture, crop selection, OCR, pause and stop, corrections, restart,
file writing, black-frame recovery and window closure. It substitutes a
temporary output path for the native save dialog.

To repeat the two still-image checks, separately obtain the original
[floating feed](https://chanchan.dev/images/projects/bdo-companion/drop-log.png)
and [item-only System sample](https://github.com/janhnguyen/BDO-Loot-Tracker/blob/master/images/calibration.png).
The images are excluded from this repository and the app.

```sh
node recognition/samples.js /path/to/bdo-drop-log.png /path/to/calibration.png
```

On Linux x64 the floating crop read both Tainted Ruins Fragment pickups
(5 and 3) in 61 ms. The System crop read 16 rows in 234 ms. Fifteen counted
automatically. One Tungrad Ruins Fragment x6 required confirmation, bringing
the total from 58 to 64. Cron Stone 9, Magical Shard 3, Sharp Black Crystal
Shard 5 and Caphras Stone 15 matched. Ten repeats of each frame added
nothing. These are sample timings and controlled crops. They do not measure
accuracy in a live game.

The packaged Linux app passed X11 window capture and Wayland display
capture on Sway with the wlroots portal and PipeWire. The Wayland test
used simulated loot. It skipped the starting row, counted two Cron Stone
pickups of four each and released capture after Cancel and Stop. Individual
Wayland windows and other portals remain untested.

Native Windows capture remains unverified. Under Wine, the Windows app
opened, but selecting a source triggered a crash in DXVK's `dxgi.dll`.

Chronically Cronline is an independent fan project. Black Desert is a
trademark of Pearl Abyss Corp. Game icons copyright Pearl Abyss Corp.
All rights reserved. See the [official Fan Site Kit](https://www.sa.playblackdesert.com/pt-br/News/Detail?countryType=pt-br&groupContentNo=6094)
and [Fan Content Guidelines](https://account.pearlabyss.com/en-US/Policy/Policy?_policyNo=42).
