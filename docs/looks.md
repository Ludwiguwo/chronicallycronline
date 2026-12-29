# Classes and looks

ChronicallyCronline includes a tier-list editor, Beauty Album, dressing room and searchable PC NA/EU patch notes. The public reference review took place on December 28, 2026 UTC. Data sources and feature limits are recorded below.

## What the public pages showed

These nine captures were saved through the T3 browser preview. They are documentation only. The application does not load these screenshots or Garmoth’s images, rankings, presets, models, code or internal services. No sign-in or download was attempted.

| Public page | Evidence | Observed behavior |
| --- | --- | --- |
| [Tier lists](https://garmoth.com/tier-list) | [Browse capture](https://garmoth.com/tier-list) | Community and personal tabs, activity, age, top class, author search and popularity |
| [Example public list](https://garmoth.com/tier-list/netherax-bugcat-endgame-pve) | [List capture](https://garmoth.com/tier-list/netherax-bugcat-endgame-pve) | Ordered specialization portraits, row descriptions, author context, likes and sharing |
| [Create tier list](https://garmoth.com/tier-list/create) | [Login gate](https://garmoth.com/tier-list/create) | The editor requires an account. Its internal interactions were unavailable. Our guest editor and keyboard behavior are independent designs. |
| [Popular presets](https://garmoth.com/beauty-album/most-popular) | [Album capture](https://garmoth.com/beauty-album/most-popular) | Gallery cards, class, time and region filters, random picks, favorites and a swapper link |
| [Public preset](https://garmoth.com/beauty-album/preset/1130420) | [Detail capture](https://garmoth.com/beauty-album/preset/1130420) | Photo and 3D choices, creator, statistics, dressing room link and an account-limited download |
| [Dressing room](https://garmoth.com/dressing-room) | [Start capture](https://garmoth.com/dressing-room) | Entry points for a new character, a file and an album preset, with an account prompt for saved characters |
| [Public editor](https://garmoth.com/dressing-room/create?class=sorceress) | [Editor capture](https://garmoth.com/dressing-room/create?class=sorceress) | Interactive character, class selector, appearance and scene categories, camera tools and history |
| [Class changes](https://garmoth.com/patch-notes) | [Class capture](https://garmoth.com/patch-notes) | Class list, keyword search, PvE/PvP modes, chart and dated entries |
| [Monster-zone changes](https://garmoth.com/patch-notes/spots) | [Zone capture](https://garmoth.com/patch-notes/spots) | Zone selection and dated source summaries |

The separate all-presets and swapper pages did not yield stable additional screenshots. The swapper here transfers selected fields from one companion look to another. Its design is independent of the unavailable account-only workflow.

The team also reviewed the [public changelog](https://garmoth.com/changelog) in T3 Preview on December 29 UTC. The public post links, creator filters, discussion model and appearance controls below describe ChronicallyCronline’s own behavior. No comments, account identities or popularity figures were imported.

## Using the tools

- **Tier lists** — Start at `/tier-list`, `/tier-list/create` or `/tier-list/mine`. Rank the 32 classes together or use 58 specialization cards. The current class roster comes from the shared [class helper](../src/lib/classes.ts), whose names and reference portraits come from the publisher’s [Class Introduction](https://www.naeu.playblackdesert.com/en-US/GameInfo/Class/Main). The publisher identifies [Archer](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=29), [Deadeye](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=34), [Scholar](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=6), [Seraph](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=32) and [Wukong](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=3) with Ascension and [Shai](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=17) with Talent. The other classes, including [Agent](https://www.naeu.playblackdesert.com/GameInfo/Class?classType=35), have separate Awakening and Succession cards. Combining cards keeps the highest placement and its note. Undo restores the previous board.
- **Moving and editing** — Drag a card or hold briefly before touch dragging. Enter opens exact placement and a class note. Alt + arrows moves between tiers and within a tier. Space picks up a card, up/down moves between rows, Space drops it and Escape cancels. Edit a tier name to change the label, color or description. Reorder tiers with the arrows. Ctrl/Cmd + Z undoes changes and Ctrl/Cmd + Shift + Z redoes them. Local edits save under My lists. The PNG is a compact visual summary, while the JSON export includes all notes and editable settings.
- **Beauty Album** — `/beauty-album/most-popular`, `/presets`, `/randoms`, `/favorites`, `/mine` and `/preset-swapper` are all under the same album prefix. Choose a card to view its gallery and live model. Photos use Embla for swipe, arrow and thumbnail navigation. Each class has one original starting design. These examples are separate from player posts and never receive synthetic popularity scores. Rank and likes refer only to this application’s community entries.
- **Dressing room** — `/dressing-room` opens the editor. `/dressing-room/create?class=dark-knight` opens a specific class design. Pick a set, mix seven equipment slots, adjust eight dye channels, change build, height, jaw, hair, lighting and pose, then save a new look or a variation. Compare a saved design against a working copy with synchronized cameras and a table of changed fields. Drag, pinch or click and scroll to control the view. Arrow keys, +, − and Home work on a focused model. The turntable is opt-in. The PNG and Add photo actions capture the current camera.
- **Patch notes** — Try `/patch-notes/agent` or `/patch-notes/spots/ash-forest-dehkia-ii`. Each class also includes applicable all-class changes. PvE and PvP filters select specifically tagged entries. General fixes remain under All. Before & after limits results to entries with a recorded pair of values. The chart counts matching indexed entries. Its totals do not indicate buffs, nerfs or total damage. Choosing a bar opens the update.

## Grind tier lists

The [public grind rankings page](https://garmoth.com/grind-tracker/tier-list) is also covered by the [grind tracker review](grind.md). Its [existing T3 Preview capture](https://garmoth.com/grind-tracker/tier-list) shows a player library with portraits, authors, age, PvE labels, likes, pins and links to browse or create lists. The capture shows no ranking for a specific named zone. The optional zone tags and the workflow for starting a draft from measurements are ChronicallyCronline additions. No player posts, pinned selections or popularity figures were imported.

Open `/grind-tracker/tier-list` for two independent views.

- **Grind tier lists** shows ranked PvE posts from the latest 100 class rankings in the active PC region. Search titles, creators or zone names, choose a zone or switch between Popular and Newest. The first five matches appear immediately. **Show more** expands the same results. Select a card for its permanent post, favorite it or open the creator’s collection. **My drafts** shows private PvE saves for the current profile across regions. The library filters leave the session comparison unchanged.
- **Session performance** uses the tracker’s current source, date range, spot, specialization setting, metric and minimum group time. Use **My sessions** or the active region’s **league** and select **Create from results**. The review shows a proposed title, grouping, placements and any omissions. If the chosen spot is in the catalog, an unchecked box lets you add its name. Cancel leaves saves untouched. **Save & edit draft** opens a new private ranking in the regular editor. You can move cards, edit notes or undo changes before deciding whether to publish.

**Browse all tier lists** opens `/tier-list?category=PvE` with additional class, date and region filters. **Create tier list** opens `/tier-list/create?category=PvE` without needing any session history. Both links carry the selected library zone. For example, `/grind-tracker/tier-list?view=mine&spot=Ash+Forest` shows private drafts tagged Ash Forest. The equivalent editor URL is `/tier-list/create?category=PvE&spot=Ash+Forest`. The [zone catalog](../src/features/grind/catalog.ts) supplies exact names, so Ash Forest and its Dehkia variants remain separate. Only PvE lists may have a zone. Switching category clears it. Older untagged lists still work with **All zones**. The optional `grindSpot` field uses the existing version 1 tier format, `looks:tiers` storage, backup validation, JSON exchange, share and `class-tiers` board. No additional account keys or server endpoints are required.

The [draft conversion](../src/features/looks/grindRankingModel.ts) reuses the [tracker calculations](../src/features/grind/insights.ts). Silver and trash rates divide combined totals by combined hours. The median uses individual silver rates. Two eligible groups and a positive leading value are required. S, A, B and C start at 95%, 85%, 70% and 55% of that leader, respectively. Lower eligible scores receive D. The proposed order within a row follows the selected metric. Unranked groups remain unplaced. A split draft requires exact class and specialization matches. When fewer than two match, the review starts with whole classes and recalculates the metric and minimum hours across each class’s runs. Save requires at least two matching cards. Samples depend on gear, buffs, sample size and route. An edited ranking represents its author’s judgment.

Only the title, card placements and optional catalog tag transfer into a new draft. Session IDs, names, notes, rates, dates, source flags, creator links and custom spot names stay out. The normal guest or account save rules apply. Sharing or publishing a ranking exposes what you put in the editor, including your own title, notes and tag. Publishing requires confirmation and a signed-in account. It creates a separate ranking post and never submits a grind league report.

## Posts, creators and favorites

Publishing opens the new post. **Copy post link** returns its existing address with current likes and discussion. **Share** creates a separate, revocable copy of the design or ranking. A snapshot omits the original discussion, creator byline and likes. Removing the post leaves separate snapshots and personal saves intact.

| Action | How it works |
| --- | --- |
| Open a published ranking or look | `/tier-list/view/<postId>` and `/beauty-album/preset/post-<postId>` resolve an individual post across regions, even when it has left the recent feed. Previously copied links containing a region query still work. |
| Browse an author | Select a creator’s name or open `/tier-list/author/<userId>` or `/beauty-album/author/<userId>`. Switch between their collections, filter entries or copy the creator link. Counts cover only the latest 100 visible entries in the selected collection. |
| Find a favorite | Use `/tier-list/favorites` or `/beauty-album/favorites`. Guests and signed-in users can bookmark posts. The album also accepts original presets and personal looks. Each page holds up to 48 bookmarks across regions. Filters apply to that page. Unavailable entries can be cleared explicitly after a successful lookup. |
| Open an original design | `/beauty-album/preset/class-dark-knight` is an example of a stable class preset. **Copy preset link** opens that design. Personal `mine-` addresses remain profile-specific. Use **Share** to distribute an unpublished look. |
| Join a discussion | Visitors can read the latest 100 comments. Sign in to like a post, write a public comment of up to 800 characters, like a comment, undo a like or delete your own comment. Comments use the original post’s region. Deleting the post also deletes its comments and their likes. |

Community browsing starts in the selected PC region, which defaults to Europe. The region selector can also show all regions. Individual post, creator and favorites pages use their specific identifiers independently of this setting.

### Public creator links

The tier editor’s **Publish** dialog has two optional fields. A ranking keeps the links supplied when it was published. Both creator collections show the links on the creator’s newest public ranking across regions. Leaving the fields blank on a new ranking clears the links on the creator pages. Older posts keep their own links. Removing the latest ranking makes the preceding one current again.

The [link validator](../src/features/looks/creatorModel.ts) accepts complete HTTPS addresses for `youtube.com` or `www.youtube.com` with an ASCII `/@handle` of 3–30 characters or a `/channel/UC…` ID, and `discord.com/users/<id>` with a 17–20 digit user ID. One trailing slash is optional. It rejects invites, videos, redirects, short links, ports, credentials, query strings, fragments, encoded paths and other domains. The app builds each outbound URL from the allowed origin and validated path. These are self-reported, unverified profiles. The app never contacts either service to establish ownership.

Links are optional metadata on public `class-tiers` posts. Invalid links are omitted independently on read. Drafts, copies, JSON exports and snapshot shares use the original ranking format without this metadata. No global account fields are changed.

## Preset swapper

Open `/beauty-album/preset-swapper`, select **Use in swapper** on a preset, or import a companion look JSON file. Imported sources last for the current editing session. The source and starting look remain unchanged. You can reverse the direction, save a new look, continue in the dressing room, export JSON or share the result. The starting class tag, pose, head angles, scene and description stay in place. Neither photo gallery transfers.

**Before** and **After** are two locally rendered, interactive 3D views of the original and the result. Drag or zoom either side to move both. They share the same scale and a floor line in full view. **Compare details** shows changed fields in the same order. **After PNG** exports the result at the chosen camera angle. Turning off **Compare with original** leaves the result visible.

| Transfer | What changes |
| --- | --- |
| Face regions | Choose eye shape, eye color, gaze and eyelids, brows, nose, jaw, mouth, lip color, ears, earrings, cheek detail or eyewear. Also available are hair style, hair color and skin tone. **Shape blend** interpolates selected numeric controls and rounds to their slider steps. Colors, styles and wink side transfer in full. |
| Outfit | Seven equipped pieces and their visibility |
| Appearance | Build, height, face, hair and the eye, skin and hair dyes |
| Dyes | The eight dye channels, including eye, skin and hair color |
| Everything | Outfit, appearance and dyes together |

The four original face studies use the same presets as the Face editor. Class tags share a common mannequin, so swapping across tags does not imply game compatibility. A repeated preset, an empty region selection or an unchanged result disables **Save as new look** and explains why. A malformed file leaves the previous preview intact. Closed eyes, hooded hair and covered faces get their own notices. The face-region view temporarily hides a hood or great helm on both sides. Toggle **Hide headpieces in preview** to inspect the equipped result. This override also applies to the PNG, while a saved or shared preset retains its actual equipment.

## Editing and discovery

- **Face and hair** — The Face editor frames the head, then restores the previous camera when you leave. Four starting profiles support changes to jaw width, eye size and spacing, brow angle, nose width, expression and lip color. Six hairstyles, ear shape, earrings, eyewear and cheek details use original meshes. The album’s **Face, body and scene** section lists exact settings. The appearance swap includes facial settings and the outfit swap includes equipment visibility.
- **Expressions and poses** — Face and Scene offer Neutral, Smile, Focus, Surprise, Wink and Serene. The presets change the brows, smile, eye openness, side glance, mouth opening and wink side together. Individual controls remain editable. Scene includes Rest, Guard, Stride, Wave and Oath, with independent head turn and tilt. These are static poses of the original mannequin. The album search matches pose and expression names.
- **Visibility** — Hide or restore a headpiece, shoulders, cape or weapon without changing the equipped item. Hidden pieces stay hidden in saves, pictures, links and comparisons. A new complete set restores all pieces. Selecting one piece makes it visible again.
- **Photo editing** — Use **Crop** beside an attached photo for a 5×6 album cover, a square or a free selection. The crop edits the compressed copy in the working look and can be undone. **Enlarge photo** opens a viewer with arrow navigation and zoom from 100% to 300% using the controls or the + and − keys.
- **Class discovery** — A preset, class editor or placement panel shows the latest indexed change that explicitly names the class, with its source and date. The full class page links to matching rankings, album designs and the dressing room. `/tier-list?class=dark-knight` matches a placement in any tier, independently of the top-tier filter. **Copy filtered link** preserves the update date, search, combat mode and before/after filter. For example, `/patch-notes/wizard?update=2026-02-12&mode=PvP&values=1&q=Flame+Knot` opens that indexed ratio change.

## Sources and coverage

The class and zone index contains **123 selected changes** from **12** Pearl Abyss PC NA/EU notices, with 82 class entries covering all 32 classes and 41 zone entries covering 37 named zones. The index is a selection of dated facts with original summaries. It omits unreviewed updates, minor fixes and changes outside PC NA/EU. Numbers reflect the specified update and may have changed since then. Damage ratios, attack multipliers, recommendations and buffs keep their own units. They do not measure total class power.

| Publisher update | Examples indexed |
| --- | --- |
| [Dec 24, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=11022&countryType=en-US) | Agent, Valkyrie, Archer and map level fixes |
| [Dec 17, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10989&countryType=en-US) | Agent Awakening, monster-zone AP recommendations and loot |
| [Dec 10, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10931&countryType=en-US) | Shai, Sage and Scholar fixes |
| [Nov 26, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10869&countryType=en-US) | Woosa, Deadeye and Pit of the Undying |
| [Nov 19, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10844&countryType=en-US) | Sage and Maegu fixes |
| [Nov 12, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10812&countryType=en-US) | Class fixes, movement behind targets and Force Palm |
| [Oct 29, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10753&countryType=en-US) | Solare resource correction |
| [Oct 22, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10726&countryType=en-US) | PvP minimum AP and skill fixes |
| [Oct 15, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10699&countryType=en-US) | Combat Analyzer and skill corrections |
| [Aug 27, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10514&countryType=en-US) | Wukong and Seraph Abyssal skills |
| [Jul 2, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=10239&countryType=en-US) | Musa cooldown and PvE/PvP adjustments |
| [Feb 12, 2026](https://www.naeu.playblackdesert.com/News/Notice/Detail?groupContentNo=9706&countryType=en-US) | AP gains, defenses, attack damage and PvP ratios |

The separate latest notices list reads `GET /api/feed?type=patch`, backed by [the official updates archive](https://www.naeu.playblackdesert.com/en-US/News/Notice?boardType=2). A dated message identifies a cached fallback. New titles can arrive before their changes have been manually indexed. Titles alone cannot reliably identify affected classes. The filterable index lives in [patchData.ts](../src/features/looks/patchData.ts).

## Original art, files and limitations

All 3D models are procedural Three.js geometry authored here. The outfit sets, silhouettes, dye palettes and character presets are original interpretations. Shared class portraits are labeled references separate from the model. There is no client extraction, game asset dependency, in-game entitlement check or claim of matching game clothing, proportions, face editing or dyes exactly. Combining pieces and extreme camera poses can reveal intersections.

WebGL2 draws the editor. The fallback projects the same meshes into a CPU depth buffer. PNG snapshots and album thumbnails use this deterministic renderer, whose lighting can differ slightly from WebGL. The 32 class portraits and six outfit previews under `public/looks` can be regenerated offline with Node, the installed tsx package and Python Pillow by running `node --import tsx src/features/looks/generate-art.mjs` from the repository root.

The exchange format is a versioned **ChronicallyCronline JSON preset**. It does not import, decode, reconstruct or export Black Desert’s native character files. The swapper preserves the destination class, copies selected design fields and excludes photos. Up to three user-owned JPEG, PNG or WebP images can be added per look. Inputs are limited to 8 MB and 24 megapixels each, then resized and re-encoded as static WebP. Submitted photos accompany exported JSON, shared links and public posts. The viewer validates data types, dye values, named pieces, class assignments, image headers and size limits. Shared presets and file imports open as previews without overwriting saves.

## Integration and verification

The shared application router supplies `tier-list/*`, `beauty-album/*`, `dressing-room/*` and `patch-notes/*`. The feature uses the existing shared Express account router, Three.js, Radix UI, dnd-kit, Sonner, Embla, React Image Crop and Recharts.

- The shared saved-state interface holds drafts in `looks:tiers`, ranking density in `looks:tier-compact`, personal presets in `looks:closet`, per-look media in `looks:photos:<id>`, and bookmarks in `looks:bookmarks`. The same string array accepts `tier-`, `post-`, `class-` and `mine-` keys. The optional `face`, `hidden`, `headTurn` and `headTilt` fields of `cronline-look-1` are validated through the existing look record schema. Older faces without `lids`, `gaze`, `mouth` or `wink` use the original defaults at render time. Guest data stays on this device. Signed-in data uses the application’s normal account sync.
- `/api/share` creates snapshot links for guests or account holders. Anyone with the link can see the shared copy. Saving another copy leaves the original intact. Public boards use `/api/board/class-tiers` and `/api/board/beauty-album` with the shared region, account, ownership and like endpoints. Publishing is explicit and requires an account. Older shared copies and public posts are independent of later edits to a personal save.
- The [board client](../src/features/looks/communityModel.ts) uses `GET /api/board/:kind/:id` for direct links and `GET /api/board/:kind` with `userId` or comma-separated `ids` for targeted reads. The shared router applies these filters before the limit. The regular listing, creator view and discussion each request at most 100 records. The discussion board is `looks-chat-` followed by the lowercase hexadecimal encoding of the case-sensitive 22-character post ID. The [account router](../server/accounts.mjs) rejects replies to deleted posts and removes their discussions on deletion.
- Run `node --test tests/looks*.test.mjs` and `npm run typecheck`. Tests exercise lazy React routes, card movement and ordering, class grouping, export layout, data validation, gallery filters, crop bounds, transfer, camera math, front/side/back renders, face controls, equipment visibility, dye changes and local image coverage. The in-memory account tests put 520 newer entries ahead of each original, verify direct, creator and bookmark lookups, and check likes, comment ownership, deletion, late replies and independent snapshot retrieval. Browser integration checks belong to the app-wide QA pass.
- [Swap tests](../tests/looks-swap.test.mjs) isolate all 15 regions, exercise blend bounds, render the resulting geometry from four angles and check equipment visibility, incompatible inputs and preservation of both originals. [Appearance tests](../tests/looks-appearance.test.mjs) verify legacy portraits, all six expressions, hand poses and head controls. [Community tests](../tests/looks-community.test.mjs) check the external-link allowlist, publication and removal across regions, and metadata isolation from personal copies.
