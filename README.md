<img src="assets/icon.svg" width="64" height="64" alt="BDOcRONS">

# BDOcRONS — Fastest BDO Outfit Box & Cron Tracker

Live Black Desert Online Central Market tracker designed to show **which outfit box will fill your pre-order the fastest right now** across PC & Console regions.

## Why BDOcRONS?

In Black Desert Online, max-price Pearl pre-orders are filled via **random lottery** among all max-price buyers (`1 / (N + 1)` odds per sale). High-volume outfits like `[Witch] Labreve` can have 300+ competing pre-orders, while active outfits for other classes or currently discounted Pearl Shop sets often have only 0–10 pre-orders and fill dramatically faster.

BDOcRONS solves this by:
- **Live Central Market Sync (`api.arsha.io` v2):** Indexes all 1,660+ Pearl Apparel sets (Premium, Classic, Awakening, Standard, Event/Universal, and Deluxe) and pulls live order-book depths and exact `lastSoldTime` timestamps.
- **Persistent Local SQLite Velocity Tracking (`data/bdocrons.sqlite`):** Polls active regions every **5 minutes**, logs exact `ΔtotalTrades` into live trade events, and computes rolling **1h / 6h / 24h / 7d** sales velocity using an Empirical Bayes Poisson-Gamma model that seamlessly upgrades from cold-start recency estimates to live observed sales rates.
- **Pre-Order Fill ETA & Odds Simulator:** Calculates exact expected wait time, median wait time, and 24h / 3d / 7d / 14d fill probabilities, while separating true max-price competitors from lower-priced bids that your max-price pre-order automatically jumps ahead of.
- **My Active PO Comparison:** Pin the outfit you currently have pre-ordered in-game (BDO limits you to 1 Pearl pre-order) and see immediately if switching to the current #1 pick would fill faster.
- **Cron Stone & Valks' Cry Calculator:** Computes exact Silver/Cron efficiency vs. the 3M NPC Blacksmith vendor (Premium: 993 Crons, Classic: 801 Crons, Awakening: 735 Crons, Standard: 543 Crons).
- **Class Velocity Breakdown & Live Sales Feed:** Compare selling frequency vs. pre-order crowding across all 32 BDO classes and watch live detected sales.

## Quick Start

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend API: `http://127.0.0.1:3001`

### Production Build & Run

```bash
npm run build
npm start
```

Production mode serves both the API and built frontend from `http://127.0.0.1:3001`.

### Tests & Typecheck

```bash
npm test
npm run typecheck
```
