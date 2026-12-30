# Application architecture

[Local setup and environment](../README.md) · [Data sources and limitations](sources.md) · [Feature directory](../src/data/tools.ts) · [Companion](companion.md)

## Request flow

For Cloudflare hosting, see the [Worker release guide](cloudflare.md).

One [Node entry point](../server/index.mjs) starts Express and opens a local SQLite database. In development, Vite provides the React shell and hot updates. In production, Express serves the built application and falls back to the HTML entry for client routes. Hashed assets use a long cache lifetime. The offline worker and HTML document are revalidated. Unknown API calls return JSON errors.

The [application factory](../server/app.mjs) accepts a database, storage directory and an HTTP request implementation for testing. The normal data directory is `.data`. It must remain outside `public` and `dist`. The development server also denies access to runtime data, environment files, private documentation and server code. Do not copy the repository root to a static web host.

[The React entry](../src/main.tsx) initializes the current session, starts React Router and installs the Radix tooltip provider and Sonner notifications. The dedicated `/overlay` browser source skips normal session initialization. [App](../src/App.tsx) owns the navigation, page title, deep links, error boundary, route splitting and persistent boss, grind and market alerts. [The command directory](../src/data/tools.ts) supplies links and search terms used throughout the app.

## Client state and synchronization

[Saved state](../src/lib/state.ts) connects React to versioned JSON records. `useSaved(key, initial)` returns the current value and a setter accepting a value or functional update. The account or guest namespace is included in storage keys. A separate account-change event updates other tabs. The default region is `EU`. Supported PC regions are EU, NA, SEA, MENA, SA, KR, JP, TW, RU and TH.

- Device writes are immediate. Account writes are debounced and retried after temporary network failures. A signed-in session can request an explicit sync in Settings. Guest records stay local. Optional guest transfer copies missing entries and avoids merging unrelated journal buckets or closet photos into an existing collection.
- A record update supplies `userId`, `key`, `value` and the last read `version`. Version zero creates a new key. A change to the journal, timer and Companion drafts can span several records. The browser sends the pending entries for that library together. Closet and photo records form a separate group. Other preferences sync independently. The [batch endpoint](../server/records.mjs) validates the final size and every version in one SQLite transaction. A retry of an already accepted value can acknowledge its new version without another write.
- A divergent write returns HTTP 409 with the account copies for the affected group. Local edits stay pending and sync pauses. In [Settings](http://localhost:5173/settings), choose **Review changes**. Compare or download both copies, then explicitly choose this device or the account for the entire group. The JSON comparison can include private content. It is intended for inspection. Use the regular backup tool for a restorable export. A newer edit during review prompts another comparison.
- A key has at most 150 characters. The server allows 450 KiB of UTF-8 JSON per record, 1,200 records and 12 MiB of values per account. The browser’s own quota can be smaller. The journal partitions history across four buckets. Image libraries use separate records for photos.
- [Backup planning](../src/lib/backup.ts) checks the version, export date, per-key schemas, journal consistency, combined size and owner before [review and restore](../src/components/Backups.tsx). The review runs again before writing. A change to a replacement target or a newly created matching key requires a fresh confirmation. Unsupported or invalid records are listed as skipped. Include validators for new data keys. Keep device permissions, local audio clips, temporary screen content, session cookies and write credentials out of exports.

## Service contracts

All paths in this table are relative to the application origin. The [request helper](../src/lib/api.ts) parses JSON, exposes HTTP status and handles empty 204 responses. Times in application records are Unix milliseconds unless the feature contract says otherwise. Write requests with a body use JSON. The default API body limit is 490 KiB.

| Endpoint | Behavior |
| --- | --- |
| `GET /api/health`, `GET /api/time` | Process health and uncached wall time for the clock check. |
| `GET /api/session` | Current site profile, Discord availability and the authenticated account’s versioned records. |
| `POST /api/register`, `POST /api/login`, `POST /api/logout` | Create or end a session with a site-specific family name and password. |
| `GET /api/auth/discord`, `GET /api/auth/discord/return` | Optional Discord OAuth flow using the identify scope and a configured return origin. |
| `PATCH /api/account`, `PUT /api/account/password`, `POST /api/account/logout-others`, `DELETE /api/account` | Rename a profile, change a local password, sign out other devices or delete the current account and its owned records. |
| `GET`, `PUT`, `DELETE /api/account/showcase` | [Public profile editor](../server/players.mjs). Signed-in reads include only the owner’s eligible posts. Publishing requires the expected family name, user ID, revision, explicit confirmation and up to 12 distinct ID and update time pairs. Deletion frees the address without deleting posts. |
| `GET /api/players/:handle` | Only published profile fields, current family name, ownership indicator and selected post summaries. A selected post can link back to this address. |
| `GET`, `PUT`, `DELETE /api/market-delivery/:region` | [Optional Discord delivery](market.md#market-notifications). Availability, the caller’s subscriptions and this region’s recent matches. Enable or revoke with the signed-in user ID and explicit confirmation. |
| `PUT /api/market-delivery/:region/reminders/:id` | An account that received a match may request a reminder in 5, 15, 60, 240 or 1,440 minutes. Use zero to cancel. A link alone grants no authority. |
| `PUT /api/records` | Authenticated version check and save. Returns the new version. |
| `PUT /api/records/batch` | Signed-in `userId` and an array of distinct `records` with key, version and value. The authenticated request accepts up to 13 MiB of JSON including metadata. The 12 MiB stored account limit and 450 KiB record limit still apply. The response includes ordered versions. A version conflict commits none of the writes. |
| `POST /api/share`, `GET /api/share/:id` | Create or read a snapshot with a kind and JSON payload up to 450 KiB. Anyone with the link can see the snapshot. |
| `GET /api/shares`, `DELETE /api/share/:id` | List or revoke snapshots owned by the current account or the original guest browser. |
| `GET /api/board/:kind`, `GET /api/board/:kind/:id` | Read newest community posts or one post by ID. The list supports `region`, `userId`, up to 100 comma-separated `ids` and a `limit` of 1–500 (default 100). Filters precede the limit. |
| `POST /api/board/:kind`, `DELETE /api/board/:kind/:id`, `POST /api/board/:kind/:id/like` | Signed-in submission, author removal and like toggle. The generic post limit is 100 KiB. Each feature validates the payload it consumes. |
| `GET /api/board/grind?league=1&ranked=1&region=EU` | Read ranked grinding and life reports for one region since the first tracked season. Pages contain up to 500 entries, newest first. If `next` is present, append its `before` timestamp and `cursor` post ID together. Tied timestamps use descending post ID. |
| `POST /api/board/grind` | [League report](grind.md#grind-league) with `userId`, `region`, public `data` and current `submittedAt` in milliseconds. The server compares the account and clock, keeps only public report fields and supplies its own posting time. A clock mismatch returns 409 with `code: "clock"`. An optional `league` projection carries the eligible silver, an optional reviewed drop breakdown and any previous-week grace request. A separately confirmed `unranked: true` submission omits the device timestamp and league projection and stays outside comparisons. Add `ranked=1` to a report list request to exclude those posts before the row limit. An identical retry with the same public key returns the existing ID. |
| `GET /api/posts`, `POST /api/reaction/:kind` | Personal publication metadata and separate article engagement counters. Views allow 180 requests per minute, separate from 30 writes per minute. Limits are per signed-in account or guest IP range. |
| `GET /api/guides`, `GET /api/board/guides/:id`, `POST /api/board/guides`, `PUT /api/board/guides/:id` | Searchable guide summaries, full article, publish and author-only revisions. The editor sends the previously read update timestamp to detect concurrent changes. |
| `GET /api/survey`, `PUT /api/survey/:id`, `DELETE /api/survey/:id` | Read [poll](../server/surveys.mjs) totals and your own choice. Writes require a matching signed-in `userId`. Supply `choice` to vote or change your answer. Deletion withdraws your vote. |
| `GET /api/market/*`, `GET /api/icon/:id` | [Regional catalogs, variants, order books, history, translations](market.md#integration) and a bounded publisher icon lookup. |
| `GET /api/feed` | Official publisher listings, keyed by type, locale and page. Inspect the returned date and fallback state. [Source details](sources.md#guides-coupons-and-updates). |
| `GET /ocr/v7/*` | [Local worker, recognition engine and English model](../server/ocr.mjs) for optional browser OCR. |
| `POST /api/broadcast/start`, `POST /api/broadcast/update`, `GET /api/broadcast`, `POST /api/broadcast/stop` | Explicitly selected, temporary [OBS readings](companion.md#second-screen-and-obs). Reads use a separate capability from updates. |

The [market archive](../server/market/quotes.mjs) keeps recent item prices, entire enhancement ladders and order books separately by region. Last-good responses retain their original retrieval times. They cannot establish a fresh observation for an alert or a new sale.

The [account router](../server/accounts.mjs) uses salted scrypt password hashes, HTTP-only SameSite cookies, 30-day sessions, server-side session revocation and request limits. Cross-site writes are rejected. Set a valid HTTPS public origin before hosting. The database uses foreign keys, write-ahead logging and cascading removal for account-owned data. The [guide service](../server/guides.mjs) and the album and tier discussion triggers remove related contributions with their parent. Shared copies obtained before revocation can survive outside the service.

## Integration points

- **Reference items** use a separate [static directory](market.md#item-directory) for item IDs, names and classifications. The [loader](../src/lib/marketDirectory.ts) reads the fingerprinted asset. A directory row alone must never satisfy a market quote or alert.
- **Prices** come from the selected PC market. Read the source and retrieval timestamp. A missing quote has different meaning from an explicit zero. [Gear](gear.md) and [enhancing](enhance.md) share material overrides. [Journal](grind.md) and [Companion](companion.md) share regional drop prices. Menu language controls item names independently.
- **[Diagnostics](../src/components/Diagnostics.tsx)** reads browser capabilities on demand and optionally checks the local OCR engine using a generated image. Its report stays on the client.
- **Timers** use a wall clock and elapsed-time records. The [boss module](boss.md) supplies the regional schedule and player reports. The planner displays temporary channel reports separately from equipment. Companion and the [grind clock](../src/features/grind/clock.ts) use the same running session.
- **[Enhancement Workshop](enhance.md#enhancement-workshop)** keeps actual attempts separate from forecasts and the simulator. The [published selection](../server/workshops.mjs) updates in the same transaction as the journal. Only listed pages appear in the directory. A Workshop [stream](../src/companion/workshop.ts) has its own channel and expiry. Publishing and broadcasting require separate actions.
- **Sharing** uses independently validated feature payloads. Validate kind, version and contents on import. Present a review before the user saves a copy. Community posts can have public authors, views, replies and likes. A private save does not publish to a board.
- **Public content** combines original guides, official wiki references, dated announcements, [class and zone changes](looks.md) and independent player submissions. The [source list](sources/public-pages.json) records public references. The screenshot gallery stays private.
- **Offline use** is opt-in. The [build step](../server/build-offline.mjs) fingerprints public files. The [service worker](../server/offline-worker.js) restricts cache access to the application shell and listed resources. Account requests, shared links, OCR models and OBS data require connectivity.

## Verification

Run the commands in [the setup guide](../README.md#verify). API tests use isolated SQLite databases. [Desktop tests](../tests/desktop) launch a temporary loopback service with saved responses and controlled browser data. The [layout sweep](../tests/desktop/layout.spec.ts) exercises registered paths, including deep links. Add new destinations to the directory and cover calculations, imports, missing data and cross-account behavior in the relevant suites.
