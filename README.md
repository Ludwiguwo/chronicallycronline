<img src="assets/icon.svg" width="64" height="64" alt="ChronicallyCronline">

# ChronicallyCronline — Fastest BDO Outfit Box Tracker

Live Black Desert Online Central Market tool that tells you **which outfit box will fill your pre-order the fastest right now** across PC & Console regions.

**Live:** https://chronicallycronline.ludwigzeppin.workers.dev

## How It Works

In Black Desert Online, max-price Pearl pre-orders are filled via **random lottery** among all max-price buyers (`1 / (N + 1)` odds per sale). High-volume outfits can sit behind 200–300+ competing pre-orders, while active boxes for other classes often have only 0–10 pre-orders and fill much faster.

- **Live Central Market Sync (`api.arsha.io` v2):** Indexes all 1,660+ Pearl Apparel sets (Premium, Classic, Awakening, Standard, Event) and tracks live order-book depths and `lastSoldTime` timestamps.
- **24/7 Cloudflare D1 + Cron Poller (`*/5 * * * *`):** Continuously records rolling trade counts and order books so rankings transition cleanly from recency estimates to true 24h / 7d sales velocity.
- **Minimal Editorial Interface:** Shows the #1 fastest box with an orbital 24h fill-odds dial and 1-click Copy for Central Market, followed by a clean ranked ledger with inline order-book inspection.

## Local Development

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://127.0.0.1:3001`

### Build, Test & Deploy

```bash
npm run typecheck
npm test
npm run build
npm run deploy
```

### Cloudflare Workers + D1

- **Worker:** `chronicallycronline` (`https://chronicallycronline.ludwigzeppin.workers.dev`)
- **D1 Database:** `bdocrons-db` (migrations in `migrations/`)
- **Cron Schedule:** `*/5 * * * *`

To auto-deploy every push to `main` via Cloudflare Workers Builds:
1. Open **Cloudflare Dashboard → Workers & Pages → `chronicallycronline` → Settings → Build**
2. Connect `Ludwiguwo/chronicallycronline` (`main` branch)
3. Set **Build command:** `npm run build:client` and **Deploy command:** `npx wrangler d1 migrations apply bdocrons-db --remote -y && npx wrangler deploy`
