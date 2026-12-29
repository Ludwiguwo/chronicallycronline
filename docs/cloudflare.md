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

## Automatic publishing

[GitHub Actions](https://github.com/Ludwiguwo/chronicallycronline/actions/workflows/production.yml) publishes each passing revision of `main` to the existing Worker. [The workflow](../.github/workflows/production.yml) runs a clean install, builds the app, runs the application and Worker tests and checks the deployment target. It skips revisions superseded during validation and runs one deployment at a time. The final step compares the [live commit](https://chronicallycronline.ludwigzeppin.workers.dev/release.json), HTML and JavaScript with the build and checks the API twice.

The GitHub environment named **production** allows only the `main` branch. It holds `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Only the publish step receives them. A replacement token needs Workers Scripts edit and Account Settings read for the deployment account. Update the environment secret when rotating credentials. Keep a single publishing workflow enabled to avoid duplicate releases. The workflow never resets D1 or applies remote D1 migrations.

### Saving changes on Linux

The [optional local publisher](../scripts/publish.mjs) watches one checkout while its user session is running. Install it once from the project root with `bash scripts/install-publisher.sh` on a Linux desktop with systemd, Node 24, npm and authenticated Git access to this repository. The installer uses a private copy of the publisher. Run the installer again after reviewing changes to that script or moving the checkout.

After two minutes without edits, the service tests a temporary copy. It commits and pushes passing changes automatically on `main`, including new source files, supported assets and deletions. It also picks up completed local commits and edits saved while the computer was offline. The service uses the Git sign-in on this machine. Cloudflare credentials stay in GitHub.

This repository is public. Keep personal notes, tokens and exports outside source folders. The publisher excludes the private research gallery, local databases, environment files, links and generated directories. It checks for common credential formats, which cannot identify every possible secret. Public item URLs and checksums needed by tests live under `docs/sources`.

To pause publication before drafting locally, run `systemctl --user stop chronicallycronline-publish.service`. To resume, run `systemctl --user start chronicallycronline-publish.service`. To turn it off across logins, run `systemctl --user disable --now chronicallycronline-publish.service`. A push already accepted by GitHub completes independently of the desktop service.

View recent checks with `journalctl --user -u chronicallycronline-publish.service -n 40 --no-pager`. Edits during validation trigger a fresh check. A failed test holds the changes locally until the next edit. Manual staging, another branch or a newer remote commit pauses publication. Finish the commit or reconcile the remote history, then return to `main`. Network problems retry with a delay. A failed GitHub check before deployment leaves production unchanged. If verification fails after deployment, compare the live revision with the Actions log before retrying or reverting.

### Manual recovery

Check the origin, Worker name, D1 binding and SQLite migration history in [the Wrangler configuration](../wrangler.jsonc). Inspect `npx wrangler whoami` and `npx wrangler deployments list`. Record the current production version and commit. Prefer reverting a bad commit on `main` and letting the workflow publish the fix. For an emergency direct deployment from a tested checkout, use `npm run deploy` with authorized Wrangler credentials and verify the site separately.

Check the live home page, a deep link, the current bundle names, the anonymous session, news timestamps, regional prices and icon responses. Test sign-in and saves with disposable records in a clean local Worker first.

Only ship files from the build directory as static assets. Keep credentials, databases, private screenshots and browser exports outside Git. Set optional Discord credentials as Worker secrets. The registered callback must match the configured origin. No credentials are required for ordinary local username and password sign-in.

## Data and recovery

The API uses a SQLite-backed Durable Object for accounts, posts and shared records. Regional public markets use separate named objects. The [storage adapter](../worker/storage.mjs) runs related updates in a synchronous transaction. Local installations keep using their separate SQLite file. The deployment does not transfer development accounts, drafts, cookies or uploaded content. The old D1 database and migrations remain intact. The legacy sample endpoint only honors a removal request with the original private receipt. New accounts and market caches never use the old D1 tables.

Keep the binding name, class name, migration tag and object names stable for routine updates. Deploy a tested prior version with the same storage schema to revert application changes. For the pre-migration site, see the [previous source tree](https://github.com/Ludwiguwo/chronicallycronline/tree/before-cronline-2026-12-29). A release that predates a new Durable Object class may require a forward deployment that preserves that class and binding. Never delete the namespace or reset D1 as a rollback step.
