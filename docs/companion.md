# Desktop companion

Open [Companion](http://localhost:5173/app) on PC Europe or choose another PC region in the header. Use a second monitor, **Open compact window**, or the floating overlay. The compact view is also available at [`/app?compact=1`](http://localhost:5173/app?compact=1). Both views use the same local workspace and timer.

[Reference app page](https://garmoth.com/app) · [Public app updates](https://garmoth.com/changelog) · [Grind journal](grind.md) · [Sources](sources.md#desktop-companion)

## Desktop app

Open **Desktop app** under **Second screen** in [Companion](http://localhost:5173/app#window-mirror) or under **Saved data** in [Settings → Account & data](http://localhost:5173/settings). Choose **Install app** if offered and confirm in your browser. Chrome and Edge also offer installation from the address bar or browser menu on supported systems. Safari on macOS Sonoma or later has **File → Add to Dock**. Use HTTPS or localhost. Keep your local server running for live features.

The installed app opens Companion by default. Choose **Start page** to switch to Home, Boss Timer, Central Market, Gear Planner or Grind Tracker. The choice is saved immediately for this browser and address, shared by local profiles and excluded from account sync and backups. If your system uses a separate storage area for installed apps, set it inside the app. A browser that launches the last open window or a saved link can override the default. Opening the normal website, a taskbar shortcut to a specific tool or a shared link preserves its destination.

Installation creates a browser app window. It does not install a game add-on, start recognition, grant access to your screen, download the offline tools or run a background timer after you close the app. Check **Download tools** in the production site’s **Account & data** section for optional [offline access](../README.md#language-and-offline-use). To uninstall the app, use its window menu or your system’s app manager. Back up guest records first if you also plan to clear site data.

## Desktop diagnostics

Open [Settings → Diagnostics](http://localhost:5173/settings?tab=diagnostics) to check the display size, pixel ratio, window capture, pinned overlay, browser storage, notifications, speech, audio, clipboard and wake lock. **Check again** refreshes the results without requesting permission. Support indicates that the browser exposes a feature. Browser settings and the operating system can still block it.

**Test reader** creates a sample image that reads “Black Stone x45” and checks the result with the local English OCR engine. The first run downloads the engine and English model from this application. No window is captured. This test cannot predict recognition quality in the game.

**View report** shows the JSON before copying. **Copy system info** copies the app name, PC region, display measurements, capability results and test status. It excludes URLs, user identifiers, saved sessions and images. The app does not submit the report.

## Record a session

1. Choose **Grinding**, **Life skills**, **Scrolls**, **Dungeons** or **Bosses**. Select a location or activity. Life skills can load a regional preset. Known locations supply suggested junk prices when available. Choose a custom spot or enter a price from the item tooltip if needed.
2. Start the timer or enter the duration. **Keep screen awake** requests a browser screen wake lock during a timed session while the tab is visible. The browser may refuse it to conserve power. Pausing or hiding the tab releases the lock. The [grind timer](http://localhost:5173/grind-timer) and the top bar use the same clock. A timed session keeps its activity and region until saved or reset. Return to its original region to resume it.
3. Enter junk quantity. Use **Add item** for other drops. Set how you will use them and check the prices, including any [custom prices](http://localhost:5173/grind-tracker/custom-prices). If the regional catalog is unavailable, the [item directory](market.md#item-directory) still matches exact names and IDs. A missing quote contributes zero to the estimate. Enter a manual price or use a saved rule. Updating prices while offline preserves your corrections when no rule exists. Set Value Pack, Family Fame, Merchant Ring, extra income and expenses under **Character, costs & tax**.
4. Choose the active build’s consumables or enter the doses used. Review price, count and duration. The full cost of each dose is deducted once. A stopped dose retains its elapsed time and cost. The journal stores the duration in the notes and the cost as a separate line. A timed reminder alone incurs no cost.
5. Check the combat or life skill details and choose **Save session**. Confirm the summary to add the run to your private journal. Publishing to a board is a separate action. **Reset timer** keeps the draft. **Clear session** discards unsaved totals after confirmation.

Each activity has a separate [regional draft](../src/companion/activities.ts). Confirm the open draft here when you want its loot, EXP, consumables and notes saved together. The journal’s standalone session editor also supports manual entry.

### Finish a run in the timer

Open **Timer settings** while a run is in progress. The [timer](http://localhost:5173/grind-timer) can include the current Companion draft in **Log session**. It uses measured time, original start time, loot, supply costs, notes and character stats. You can edit the copy before saving. An older compatible draft starts unchecked. A different location or region keeps its own data.

Canceling leaves the clock paused and the draft available. If another tab changes the timer or the included draft while you review it, reopen **Log session** before saving. Saving resets this run, including the used supply counts and accumulated loot. Your goals and character setup remain available. Turn off **Include Companion draft** to log the timer separately.

### Unfinished runs

Open [Unfinished](http://localhost:5173/app#unfinished-runs) and choose **Save for later** to switch activities. This stops the timer, capture and overlay. It keeps your time, character, loot, expenses, notes, goals and prices together. The journal shows **Unfinished runs** when this region has saved drafts. Unfinished runs stay out of journal totals and public reports.

Select **Restore** to review a run. Choose **Resume timer** to continue immediately, **Open paused** for a timed run or **Restore draft** for a manual entry. Time away is excluded. Unchanged reminders keep their elapsed offsets and missed alerts stay silent. A new reminder starts a fresh interval. Finish or set aside a running timer and any draft for the destination activity first. Restoring replaces the idle setup for that activity.

Each PC region holds up to 12 runs and 440 KiB in total. The [saved list](../src/companion/unfinished.ts) is included in backups and signed-in sync. A full list needs an explicit removal or restore before another save. If the record changed in another tab, reopen the list to check it. A storage error cancels the move and the browser attempts to restore the previous records. Account sync sends the linked entries in one transaction. If a second device edited one of them, [review both copies](integration.md#client-state-and-synchronization) before choosing which run to keep.

## Read the item log

Choose **Read log** and paste text such as `Black Stone x45`. An item name can be in English or the current [menu language](market.md#localized-item-names). English and translated matches use the same numeric market ID. Review items with missing or ambiguous matches individually.

For images, choose a PNG, JPEG or WebP up to 18 MiB and 42 megapixels, paste an image, or choose a window in the system prompt. Crop to the visible lines. Try **Light text on dark** for bright lettering and set **Newest first** when needed. **Read once** fills the editable text box. **Watch log** starts a fresh batch from the visible lines and begins checking for changes. Use **Stop & review** before confirming the selection.

The [reader](../src/companion/ReadLog.tsx) compares successive batches of up to 2,000 lines. It can skip identical prepared frames. It uses exact overlap to remove repeats, so repeated identical drops, a rapidly scrolling list, animations, occlusion or missed frames can affect counts. Check the individual quantities and projected proceeds before **Add to loot**. A draft can contain 80 loot and consumable rows combined.

## Read combat EXP

In **Combat, EXP & drop rate → EXP reader**, enter a reading such as `Lv. 62 12.3456%`. A bare percentage uses the selected character level. You can also crop a screenshot or a chosen window to the level and percentage. **Read EXP** shows recognized text and confidence. Correct it before applying.

- **Use as start** resets the recorded gain. **Use current EXP** counts the difference from the previous confirmed value. **Exclude this gain** updates the current bar without counting the increase toward the session.
- For automatic readings, start the timer, confirm the first value and choose **Watch EXP**. The interval can be 15, 30 or 60 seconds. Keep the reader open. Pausing the timer suspends readings. The first new frame after a break sets a fresh baseline. Progress between the last confirmed sample and that frame is excluded, so check the bar just before pausing.
- Automatic readings stop for review on a level change, decreasing bar, ambiguous text, low confidence (under 70) or a jump of more than five percentage points. These are conservative local checks. A plausible OCR error can still pass. Verify the total before saving. Keep each run within a single level. Level 75 is the current cap.
- The [calculator](../src/companion/combat.ts) estimates time remaining from the current percentage and gain per elapsed hour. The starting percentage and excluded gain stay out of the saved journal entry. Editing a level, start or gain in the manual fields clears the exclusion.

## Goals, alerts and sounds

[Grind goals](http://localhost:5173/app#grind-goals) support up to eight objectives for net silver, an item, junk, kills, minutes or EXP. Reorder them with drag handles or the keyboard. Repeat objectives separately or count completed groups. Resetting a goal moves its starting point and preserves recorded loot.

[Session alerts](http://localhost:5173/app#session-alerts) can show a message, play a chime, speak with the installed English voice selected in Boss Timer, or send a browser notification if permitted. **Screen alerts** compare up to six small crops of a chosen video stream. Pick a representative state before arming each rule.

| Alert | What the reader checks |
| --- | --- |
| Crafting | Motion must occur before a sustained stop can trigger an alert. |
| Buff or fairy | A persistent change from the original active icon can signal a missing effect. |
| Loot gauge | Calibrate with the gauge active. The alert checks for a missing active gauge after 30 seconds of running or a gauge left on after 20 seconds of pause. |

The [sensors](../src/companion/signals.ts) compare pixel changes. Movement, a covered icon or a changed interface can trigger a false alarm. They cannot establish game state with certainty. Stalled or muted video interrupts detection. Stop capture and recalibrate when an icon moves.

### Buff and loot gauge uptime

Choose **Screen alerts** and select **Active buff** or **Loot gauge**. Name the buff or select the lit gauge level. Crop the icon tightly and keep changing numbers outside it. Choose **Watch area**. Open **Uptime** on the active row to see the current match and estimated time.

For a gauge, switch the game to another state and choose **Sample Level 1**, **Sample Level 2** or **Sample Off** to add that reference. A second sample too similar to a different state is rejected. Unrecognized or ambiguous samples stay unmatched. The [meter](../src/companion/uptime.ts) counts only intervals up to three seconds long with matching readings at both ends. Paused and interrupted capture time is excluded. The denominator is watched time during a running session. An icon can be covered, obscured or mistaken for a different buff, so this estimate can differ from actual effect time.

Choose **Save reading** before stopping the watch. This saves the reviewed numbers and label to the draft. Repeating it updates that reading. The references and frames are never saved. A fresh run starts a new measurement. In **Consumables**, choose **Track cost** to match a reading to the correct item. Confirm the price and quantity. Several items can share an icon, and the reading alone deducts no silver. Remove a linked expense before deleting its reading. Up to 12 saved readings can go into the private session notes, subject to the 2,000-character notes limit. OBS and public reports omit these notes.

### Item sounds

[Drop sounds](http://localhost:5173/app#drop-sounds) supports up to 12 priority rules. Select specific items, a unit or stack value, or all drops, with up to 32 entries in each item selection or exclusion list. The first eligible rule plays once per batch. A live cue is provisional. Confirming an already announced batch does not repeat the cue. Price edits and synchronization are silent.

**Rare flash** is an optional early cue. Enable live alerts, choose a sound and use **Watch log**. To watch a different part of the same window, choose **Set rare log crop**, select the area and return to the item log. The [detector](../src/companion/flash.ts) watches a low-resolution color sample for a new band of gold. A static highlight, a broad scene change or a stalled frame should stay silent. A cue silences the next changed batch captured within six seconds. It never adds an item. Color, animation speed and window visibility can produce missed or false cues. The separate crop is discarded when sharing ends.

Four built-in sounds are available. The [local library](../src/lib/soundLibrary.ts) accepts up to 12 decodable MP3, WAV or OGG clips per profile. Each clip must be at most 2 MiB and 15 seconds. The browser keeps audio in IndexedDB. A synced rule with no matching clip on this device uses the Coin fallback. Sound files stay outside backups and OBS.

## Second screen and OBS

**Open overlay** or **Pin overlay** opens an independent dashboard. [Document Picture-in-Picture](https://developer.mozilla.org/en-US/docs/Web/API/Document_Picture-in-Picture_API) is used where available. Otherwise allow a normal pop-up. The browser and operating system decide whether the window stays above a full-screen application.

- In **Overlay editor** use the compact list or the 16∶9 board. Drag or use the keyboard to position widgets. Resize, lock, group, hide or set an individual tint. Right-click a title to pin the panel above other widgets on the same board. Proximity fading follows the pointer inside the floating window. You can load a temporary screenshot for alignment. The layout stores positions and styling. Narrow windows below 680 pixels use the list.
- **Next boss** groups simultaneous regional spawns. Choose Panel, Art, Pill or Ledger. Ledger shows the next three time slots. Enable **Only followed bosses** to use the selections in Boss Timer, including when alerts are muted. OBS shows just the next group. The upcoming countdown changes color in the last five minutes.
- **Game time** uses the estimated day and night cycle. Select a 12-hour or 24-hour clock and a row or pill display. A separate OBS game clock layout carries only the chosen format and style. The viewer calculates the game time without seeing the broadcaster’s time zone.
- **League rank** shows your published regional position for a UTC week, month or quarter. Choose compact, crest or strip. **League chase** adds the draft’s net silver to your published total for a projection. Compare with everyone in the regional sample or only the [rivals you follow](http://localhost:5173/grind-tracker/league?view=following). The amount needed to pass a tied player is one silver. Optional rank-up chimes announce new personal best positions during play. Each widget can be limited to a running session. An OBS chase reading includes projected position, board type, period, number of players and remaining gap. Personal identities and the list of followed players stay private.
- **Recent summary** includes the current draft and matching journal entries for the selected activity and region. Choose 1, 3, 7, 14 or 30 local calendar days, or a start date. It ranks the top three earners and counts up to three item objectives.
- [Window mirror](http://localhost:5173/app#window-mirror) shows a cropped guide or map. Use the system chooser, set the crop and open the floating view. Closing the mirror or leaving the page stops its tracks.
- **OBS source** lets you select measurements, start a temporary link and copy it to a Browser Source. Keep the companion page open. Use the combined display or copy a single-widget address with a transparent background. **Every link for one broadcast grants access to all measurements selected for that broadcast.** Select fewer measurements at the start if needed.

[OBS frames](../src/companion/broadcast.mjs) always include elapsed time, timer state and display formatting. The optional fields can expose location, loot, goals, earnings, combat values, recent history summaries, boss times and ranking. Review custom labels before sharing. There are no frame fields for credentials, raw pictures, character or family identity, or journal notes. An item name that contains private text can still reveal it.

The [relay](../server/broadcast.mjs) keeps only the latest accepted frame in process memory. The read key is in the link fragment and is sent to the server by the reader in a request header. A separate write key authorizes updates and revocation. Stop the broadcast to revoke the link. Streams expire after three minutes without readings, after twelve hours total or on server restart. Anyone who saved a displayed value can keep their copy.

## Browser requirements and verification

These are browser tools. They do not access game processes, installation folders or game credentials. Window capture uses [getDisplayMedia](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) with audio disabled. HTTPS or localhost and explicit selection are generally required. Minimized windows can freeze. The browser may throttle background tabs and notifications. Keep the source visible when possible.

The [capture controls](../src/companion/CaptureSource.tsx) stop the selected video tracks on dismissal and discard results from replaced sources. [Tesseract.js](../src/companion/ocr.ts) processes the crop locally with English language data [served by this application](../server/ocr.mjs). No screenshots are uploaded for recognition. Confirmed draft data follows normal [account and backup rules](integration.md). Uploaded photos in a published Beauty Album post follow the separate [album rules](looks.md).

Tests use synthetic video, rendered English text, generated audio fixtures and isolated accounts. See [capture and integration tests](../tests/desktop/integration.spec.ts), [activities](../tests/desktop/activity.spec.ts), [EXP](../tests/desktop/exp-reader.spec.ts), [overlay](../tests/desktop/overlay.spec.ts) and [sound controls](../tests/desktop/drop-sounds.spec.ts). A test browser cannot establish real game recognition accuracy, exclusive fullscreen support or compatibility with every OBS release.
