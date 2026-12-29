# Cloudflare release

The production origin is [chronicallycronline.ludwigzeppin.workers.dev](https://chronicallycronline.ludwigzeppin.workers.dev). The repository keeps local Node hosting and Worker hosting. The [Worker entry point](../worker/index.mjs) uses the same API routes, password hashing, validation and market parsers as the [Node app](../server/app.mjs).

## Build and verification

Use Node 24, npm and the version of Wrangler in the lockfile. No account is needed for local tests.

```sh
npm ci
npm test
npm run cf:check
npm run test:worker
```

For manual testing, run `npm run cf:dev`. Local Worker state stays in the ignored Wrangler directory. A normal `npm run build` targets the Node host. For Workers, `npm run build:client` also copies the five OCR runtime files, compressed public market snapshots and static response headers. Deploying a bare Vite build leaves these resources missing.

## Production

1. Check the origin, Worker name, D1 binding and SQLite migration history in [the Wrangler configuration](../wrangler.jsonc). Inspect `npx wrangler whoami` and `npx wrangler deployments list`. Record the current production version and commit.
2. Run `npm run deploy` from the tested checkout for a manual release. When using Workers Builds, the build command is `npm run build:client` and the deploy command is `npx wrangler deploy`. Avoid running both release paths for the same commit.
3. Check the live home page, a deep link, the current bundle names, the anonymous session, news timestamps, regional prices and icon responses. Test sign-in and saves with disposable records in a clean local Worker first. A successful health check alone does not demonstrate upstream freshness.

Only ship files from the build directory as static assets. Keep credentials, databases, private screenshots and browser exports outside Git. Set optional Discord credentials as Worker secrets. The registered callback must match the configured origin. No credentials are required for ordinary local username and password sign-in.

## Data and recovery

The API uses a SQLite-backed Durable Object for accounts, posts and shared records. Regional public markets use separate named objects. The [storage adapter](../worker/storage.mjs) runs related updates in a synchronous transaction. Local installations keep using their separate SQLite file. The deployment does not transfer development accounts, drafts, cookies or uploaded content. The old D1 database and migrations remain intact. The legacy sample endpoint only honors a removal request with the original private receipt. New accounts and market caches never use the old D1 tables.

Keep the binding name, class name, migration tag and object names stable for routine updates. Deploy a tested prior version with the same storage schema to revert application changes. For the pre-migration site, see the [previous source tree](https://github.com/Ludwiguwo/chronicallycronline/tree/before-cronline-2026-12-29). A release that predates a new Durable Object class may require a forward deployment that preserves that class and binding. Never delete the namespace or reset D1 as a rollback step.
