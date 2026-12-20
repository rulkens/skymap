# Skymap — deploy, R2 sync, cache & CORS

Read this before any deploy, R2 sync, cache/CORS, or `.env` work.

## Deploy workflow (Cloudflare Workers Assets + R2)

Two Cloudflare resources serve CosmoMap, updated independently. The Worker is `cosmomap` (`wrangler.toml`), the site is `https://cosmomap.org/`, the app `https://cosmomap.org/app/`, and the bucket `cosmomap-data` is served at `https://data.cosmomap.org`:

- **The static shell** (HTML, JS, CSS, WGSL, `_headers`, famous WebPs) ships to **Workers Assets** automatically on every push to `main` (Cloudflare's GitHub integration builds and uploads `dist/`). No local CLI step — `npm run deploy` is just `git push origin main`.
- **The `.bin` catalog files** (~280 MB across tiers + filaments), plus famous/hi-res images, planet textures, baked mesh-body assets, and the baked Earth virtual-texture tiles, live in **R2** at `data.cosmomap.org`, synced manually via `npm run sync-r2-secure` after a `build-tiers` rerun, **not** on every push. (Large tiers exceed Workers Assets' per-file caps; R2 has no caps, zero egress fees, and decouples catalog refreshes from code deploys.)

A full data-refreshing deploy:

1. `npm run build-tiers` — regenerates all `public/data/*.bin`.
2. `npm run build-filaments` — only if filaments need rebuilding (rare).
3. `npm run build-surface-tiles` — only if the Earth surface virtual texture needs rebaking (rare). Read "Earth tile versioning" below first — changing pixels without bumping the version leaves the CDN serving the wrong imagery.
4. `npm run sync-r2-secure` — uploads changed files across every group (see "R2 sync architecture" below), then purges matching CDN URLs for the groups that aren't immutable; idempotent, so rerunning only moves bytes that differ. The wrapper loads `CLOUDFLARE_API_TOKEN` + `CLOUDFLARE_ZONE_ID` from the OS secrets store; bare `sync-r2` (no-bash fallback) skips the purge without credentials, leaving stale CDN bytes until TTL expiry.
5. `npm run deploy` — pushes `main`; Cloudflare rebuilds the shell (~30 s).

Each `build-*` script above already tails with `npm run build-data-manifest`, which writes `public/data/manifest.json` **last**, after every file it names, so a run always leaves one coherent manifest. Baked mesh-body assets (`npm run build-meshes` — per-tier `<key>-<tier>.mesh` (e.g. `curiosity-small.mesh`) plus its three PBR WebPs, and a contact-shadow WebP for seated keys, under `public/data/meshes/`) follow the same rule: `DATA_FAMILIES` (`tools/deploy/r2/dataFamilies.ts`) tracks them by name, so they ride their own `mesh-body` and `mesh-texture` family groups in `sync-r2-secure`, with nothing extra to configure. A hand-run `tsx tools/…` invocation skips that tail and must be followed by the pass manually — `sync-r2-secure`'s drift guard refuses to sync when the tracked set doesn't match the manifest.

### Why there is a Worker

Cloudflare Workers projects are either "Worker + Assets" or "Assets-only". On an assets-only project the dashboard's Variables-and-Secrets panel is disabled ("Variables cannot be added to a Worker that only has static assets"), so a tracked `.env.production` would be the only way to feed `VITE_DATA_BASE_URL` to the build. Any Worker script (`src/worker.ts`) makes the project Worker + Assets, which gives the dashboard runtime variables and secrets; the contact endpoint's configuration lives there, never in git. The script hands every request but `POST /api/contact` to the `ASSETS` binding, so caching, content types and the SPA fallback stay the binding's.

### The site, the app and the dev-tool pages

The website owns the root of `dist/`; everything else is a subfolder listed in `tools/utils/io/toolPages.ts`. The app's entry is `app/index.html`, so `vite build` writes it to `dist/app/` and it is served at `/app/`, with its hashed chunks in the root `assets/`. The Worker answers `/app` with a 301 to `/app/` (`run_worker_first` in `wrangler.toml`); deep links keep their query and hash across it. A path that matches no file gets the site's `404.html`. In dev (`npm run dev`) the app is at `localhost:5173/app/` and `/` redirects there; tools that open a deep link build it with `tools/utils/browser/appUrl.ts`.

`npm run build` also builds the tool pages (galaxy-renderer, mcpm-workbench, flow-workbench) into matching `dist/` subfolders, so the same Workers Assets push serves them at `cosmomap.org/<page>/`. Their vite configs switch on `command === 'build'`: base gets the subpath prefix, `publicDir` is dropped (absolute fetches like `/images/famous-curated/...` resolve against the root statics), and `envDir` points at the repo root so `VITE_DATA_BASE_URL` is inlined — the workbench then loads manifest + catalog tiers from R2 directly, covered by the existing same-origin CORS rule. Dev servers (5400/5500) are untouched.

The website (`packages/website`, an Astro npm workspace) builds last (`npm run site:build`) into the root of `dist/`, with `emptyOutDir` off so the app and tool pages stay. It is indexable: every page has a canonical address, and the build writes `sitemap.xml` and `robots.txt`. It ships no `publicDir` of its own, so pages reference the shared root statics (`/fonts`, `/favicon.svg`, `/og-image.jpg`, `/images/featured`, `/lut`, and the font urls in `packages/shared/src/styles/tokens.css`) root-absolute; the app references the same files from `/app/`. `public/_headers` carries the site's `/_astro/*`, `/shots/*` and `/pagefind/*` cache rules. Dev: `npm run site` (port from `DEV_PORTS.website`). The repo runs Node 24: `.nvmrc` is the one pin, CI reads it through `node-version-file`, and `engines.node` matches it (the website's Astro 7 alone needs 22.12 or newer).

Code-only change: **step 5 alone is enough**. The `.bin` files stay out of git (`public/data/*.bin` gitignored): they are deterministic build artefacts, and committing them would bloat clones and drift against pipeline settings.

The runtime `cloudLoader` requests `<source>-<tier>.bin` per source; callers keep passing that logical path, and `dataUrl()` is the single choke point that resolves it — through the boot-fetched `manifest.json` (logical path → content-hashed path, e.g. `galaxy-catalog/v9/sdss-large.bin` → `galaxy-catalog/v9/sdss-large.a3f19c2e.bin`) — before prefixing the result with `VITE_DATA_BASE_URL` from the committed `.env.production` (rest of `.env*` gitignored — see the .gitignore docblock). Dev has no `.env.development`: `dataUrl()` falls back to `''` and Vite serves `public/data/*` at `/data/` — the on-disk tree is hashed there too, so the manifest resolves the same way in every environment. A complete R2 sync includes every variant the runtime might request; the `buildGroups()` table in `tools/deploy/syncR2.ts` encodes the full set.

### R2 sync architecture

`tools/deploy/syncR2.ts` is only an entry point: it assembles a list of groups and runs each through `syncGroup()`. Selection, transport, ETag diffing and CDN purging live under `tools/deploy/r2/`. Each `R2SyncGroup` (`tools/deploy/@types/R2SyncGroup.d.ts`) carries its own policy — `transport`, `cacheControl`, `purge`, `gzipOnWire` — rather than the script hardcoding one policy for everything. The `public/data` uploads split into one group per `DATA_FAMILIES` row, each carrying that row's `gzipOnWire`; a manifest value no row claims stops the sync before any byte moves. `npm run sync-r2 -- --dry-run` prints every object's key, transport, cache header, purge and gzip flag without touching the network.

Two transports exist (`tools/deploy/@types/R2Transport.d.ts`):

- **`wrangler`** spawns one `npx wrangler r2 object put` per file, skipping any file whose MD5 already matches R2's. The remote MD5s come from one parallel `rclone md5sum` of every compared key per run (`r2/listRemoteHashes.ts`, shared with the immutable-key preflight below; without S3 credentials it falls back to a HEAD per file), and local ones from `node_modules/.cache/skymap-sync/hashes.json`, keyed by path, size and mtime, so an unchanged file is not re-read or re-gzipped. Fine for dozens of large artefacts: the `.bin` tiers, famous/hi-res images, textures, extra files, and every surface-tile manifest. It refuses files over 300 MiB, so the mesh sources (Vesta's 340 MiB mosaic) go `bulk`.
- **`bulk`** hands a whole group to a single `rclone copy` (`tools/deploy/r2/uploadViaRclone.ts`), which owns listing, diffing, retry and concurrency itself. The reason it exists: at wrangler's ~1-2 s process-startup cost per file, the 10912 Earth tiles would take 3-6 hours before a single byte moved. rclone sets headers but never compresses, so a `gzipOnWire` bulk group copies from a staged tree of gzipped files with `Content-Encoding: gzip`; verified against the real bucket on 2026-10-11 with a one-object probe: R2 keeps `Content-Encoding: gzip` on an rclone upload (a 1 MB file served as 3119 bytes, bytes identical after `--compressed`), and the second run transfers nothing. rclone runs with `--checksum`: it compares each file's MD5 with the ETag in the bucket listing, because the default size+mtime check costs one HEAD per object (about 3 minutes for the ~41k-file images group with nothing to send); `gzipSync` is deterministic, so a re-staged file hashes the same. No `Cache-Control: no-transform` is needed.

The Earth tiles are split into two groups because of that. `buildGroups()` builds one tiles group and one manifest group per `SURFACE_TILE_REGISTRY` row, keyed by each row's `manifestKey` (as built 2026-09-17: `earth` and `mars`, the first non-Earth row through this path), with every tiles group ahead of every manifest group. The tile bodies (`collectSurfaceTiles.ts`) go up via `bulk`, `cacheControl: immutable`, `purge: false`. Each row's manifest (`collectSurfaceTileManifest.ts`) is a separate `wrangler` row placed after every tiles group — it's the pointer the runtime reads to discover that row's tiles, and must never name a tile this run hasn't finished uploading. `collectSurfaceTiles` reads the tile list from the bake's `<manifestKey>/index.txt` rather than walking the tile tree: the bake writes that index last, so an interrupted bake leaves no index and the sync correctly uploads nothing rather than a partial tile set.

Each octree catalog's chunks (the star catalog's are `public/data/star-catalog/v2/stars/<level>-<morton>.<hash>.bin`, about 1000 objects per bake) ride one more `bulk` group, `Octree chunks (<family>/<name>)`, one per entry of `OCTREE_CATALOGS` (`tools/deploy/r2/octreeCatalogs.ts`, which also generates the index and chunk `DATA_FAMILIES` rows): `immutable`, never purged, and `gzipOnWire`, so they go up from the gzipped staging tree. `collectOctreeChunks.ts` lists a catalog's chunks by reading headers down from its manifested index rather than walking the disk (chunks nest; each object names its own children), and the index (`stars.bin`, a hashed `wrangler` file in the `star-catalog-v2-index` family) is written last by the bake, so an interrupted bake uploads no partial set. The group sits with the surface-tile groups, before every manifest group: the data manifest names the index, and the index names the top chunks, which name the rest. Chunk names carry their own content hash, so a re-bake writes new keys; the old chunk objects stay in R2 (`rclone copy` never deletes), and pruning them is a manual step. The drift guard in `collectDataFiles` still walks the chunk directory and skips every entry (the chunk family is `bulk`, so `allowDataFile` rejects it), a few thousand cheap stat calls.

Each group also carries `offline`, which marks what the desktop kiosk app (`packages/desktop`) mirrors to disk: everything except `Extra files`, `Mesh sources` and `Cloud bake inputs`. After the upload loop, `syncR2.ts` builds `OfflineInventory` (`r2/buildOfflineInventory.ts`) from the offline groups in table order, with the sha256 and size of the local raw bytes, writes it to an OS temp path (never `public/data/`, which the manifest drift guard polices) and uploads it as `data/offline-inventory.json`, `no-cache` and purged, after the data manifest. An offline group with no files (its bake never ran on this machine) makes the build throw: every other upload still lands, the inventory is skipped, and the script exits non-zero naming the group, because publishing it would make every desktop prune files still on R2. The desktop's partial-sync guarantee rests on the pointer-last invariant: a pointer file (data manifest, tile manifest) is uploaded after every file it names, and anything a pointer names is immutable at its key (content hash or versioned prefix). An asset family that breaks it breaks the kiosk too.

The `Mesh sources` group backs up the pristine downloads and edited `<key>.blend` files listed in `meshes.sha256` under `data/raw/meshes/`; restoring from that backup is `data/raw/meshes/README.md`.

The `Cloud bake inputs` group mirrors the cloud bake's thirteen fixed inputs (`CLOUD_INPUT_KEYS`: the baseline `cloud_combined_8192.tif` and the twelve Blue Marble 2004 months) at their `data/raw/textures/<file>` registry paths, `bulk`, `immutable`, never purged. The nightly clouds leg fetches them from there (`fetch-cloud-inputs`), never from NASA: eoimages.gsfc.nasa.gov timed out its first CI run. `textures.sha256` pins every one, and the fetch refuses a file with no pin or a different hash, so the bytes never change and the owner's `sync-r2-secure` uploads them once; later runs find them unchanged. A machine without the files skips them.

If a bulk group has files but the credentials below are missing, `syncR2.ts` fails in a preflight before any upload starts, rather than partway through a run. A second preflight then lists every `refuseOverwrite` group's keys on R2 in one read-only `rclone md5sum` and, if any key already there holds different bytes, aborts the whole sync naming each key by prefix (`r2/immutableKeyClashReport.ts`; a key not yet on R2 is a normal upload); `--immutable` on the copy stays as the backstop. `npm run sync-r2-secure -- --dry-run` runs it too; bare `sync-r2 -- --dry-run` has no S3 credentials and skips it.

#### Earth tile versioning

Tile keys sit under a versioned prefix (currently `earth-tiles/v11`; the `TILE_PREFIX` constant in `tools/textures/surfaceBodies/earthSurfaceBake.ts` is the source of truth, written into `manifest.json` and read back from there by the runtime — `surfaceTileStream.ts` takes the prefix off the manifest, so a version switch needs no code deploy). The tiles are served `public, max-age=31536000, immutable` and never purged, so **re-baking changed bytes means bumping that version** — the sync's immutable-key preflight refuses a re-bake that skipped the bump, before anything uploads. Edge caching of the archives is recorded under "Edge caching of `.bin` and `.json`" at the end of this file. Reusing a version leaves stale bytes in two caches: the edge can be purged, but a **browser** cache holding an immutable object cannot be, so a returning visitor is stuck mixing old and new tiles — for height tiles that means some patches displaced and some flat, with seams between them.

**Archives are immutable by enforcement.** The tiles under a prefix are per-level `.idx` + `.pack` archives (raw, not gzipped: `Content-Encoding` would break byte offsets), read with HTTP Range. One added tile shifts every later offset, so an archive can never change in place. The surface tile groups therefore set the bulk transport's `refuseOverwrite: true`, which passes rclone `--immutable`: a sync that would overwrite an existing remote object with different content fails and names the file. The flag is explicit on those groups only; the octree chunk groups are `immutable` too but gzipped, and a zlib upgrade changing the gzip output would trip a flag keyed on `immutable`. Before the code deploy, the only readers of a new prefix are the owner and agents, so a fix may replace the files: delete the objects on R2, re-sync, purge their URLs. After the deploy there is no exception, and any change to a published file (even one added site band) takes a new prefix and a full upload of that body (~600 MB for Earth). **No published file ever changes**, but a new product's archives are new files, so they may join a published prefix (night did, under v11). That holds only if no earlier sync uploaded that product's files under the prefix: a new product added under a live prefix counts as a changed file when it did (Mars v2 → v3, 2026-11-26).

A manifest SHAPE change (not just pixels — e.g. `bands` growing a second band) is a sharper case: `fetchSurfaceTileManifest`'s runtime guard rejects any manifest shape it doesn't recognise, so between a merge that changes the shape and the next `npm run sync-r2-secure`, every client fetches the stale R2 manifest, gets rejected, and surface tiles are OFF in production entirely — the sync is a blocking merge step, not a follow-up.

A height-only re-bake moves in this order, because only the height product's bytes changed: rename the local tree to the new prefix and rewrite `<manifestKey>/index.txt` and the `prefix` field in `<manifestKey>/manifest.json`; server-side copy `<old>/albedo` to `<new>/albedo` (same bytes, new prefix — no re-upload, `rclone copy r2:cosmomap-data/... r2:cosmomap-data/...` within the bucket); `bulk`-upload the new `<new>/height` tiles; sync the manifest last, which is the atomic switch since it is `no-cache` and purged. Height display is OFF in production for that whole window — the manifest still names the old prefix's height tiles, and the new decoder rejects them. That was the v8 → v9 move (raw f32 `.bin` → lossless Terrain-RGB `.webp`) and the v9 → v10 move (the `SHGT` header chunk grew the CPU post grid, so every height tile's bytes changed while its pixels did not). Prune the superseded prefix once the new one verifies.

A new EOX region adds tiles to a few levels, and a level's archive changes as a whole, so it takes a new prefix and a full upload of that body (local steps in [DATA.md](DATA.md), "Adding an EOX region"). The old prefix stays valid throughout, so nothing goes dark; the manifest, synced last, switches the prefix. A server-side copy of `<old>` to `<new>` helps only for products whose levels are unchanged: their copied archives match the deterministic re-pack byte for byte, so rclone's checksum skips them, while any changed level's copied `.idx` and parts differ and `--immutable` fails the sync on them. The v10 → v11 move predates archives and went the loose-tile way.

#### Credentials

The `bulk` transport needs R2's **S3 API** credentials (`tools/deploy/r2/rcloneEnv.ts`), which are a different thing from the Cloudflare API token wrangler uses. Create them in the Cloudflare dashboard under R2 → Manage API tokens → Create token → Object Read & Write; you get an account id, an access key id, and a secret access key. `syncR2Secure.sh` loads all three from the OS keychain:

```
security add-generic-password -a "$USER" -s skymap-r2-account-id        -w 'ACCOUNT_ID'
security add-generic-password -a "$USER" -s skymap-r2-access-key-id     -w 'KEY_ID'
security add-generic-password -a "$USER" -s skymap-r2-secret-access-key -w 'SECRET'
```

rclone is configured entirely through `RCLONE_CONFIG_R2_*` environment variables, so no secret is ever written to a config file on disk. That means a bare `rclone … r2:…` fails with `didn't find section in config file ("r2")`: every hand-run command in this file, such as the server-side copies above, needs those variables set first. The subshell keeps the secrets out of your shell afterwards:

```
(
  key() { security find-generic-password -a "$USER" -s "$1" -w; }
  export RCLONE_CONFIG_R2_TYPE=s3
  export RCLONE_CONFIG_R2_PROVIDER=Cloudflare
  export RCLONE_CONFIG_R2_ACCESS_KEY_ID="$(key skymap-r2-access-key-id)"
  export RCLONE_CONFIG_R2_SECRET_ACCESS_KEY="$(key skymap-r2-secret-access-key)"
  export RCLONE_CONFIG_R2_ENDPOINT="https://$(key skymap-r2-account-id).r2.cloudflarestorage.com"
  export RCLONE_CONFIG_R2_NO_CHECK_BUCKET=true
  rclone copy r2:cosmomap-data/<from> r2:cosmomap-data/<to> --checksum --transfers 32 --checkers 32 --progress
)
```

### Films (`films/` prefix)

Rendered takes that are too big to mail (a 4096² dome take is ~2 GB) go to the same bucket under `films/<YYYY-MM-DD>-<take>.mp4`, served at `https://data.cosmomap.org/films/...`. They are one-off deliverables, so they are deliberately outside `syncR2.ts`'s groups: upload with `rclone copyto <file> r2:cosmomap-data/films/<name>.mp4 --header-upload "Content-Type: video/mp4"` using the S3 credentials above, and list what is there with `rclone ls r2:cosmomap-data/films/`. The prefix carries a lifecycle rule that deletes objects after 90 days, so a link mailed out is temporary by design and nothing has to be remembered; re-apply the rule with `npx wrangler r2 bucket lifecycle add cosmomap-data films-expire-90d films/ --expire-days 90` if the bucket is ever recreated.

### Live datasets (`data/live/v1/` prefix, nightly, automated)

One registry, `src/data/live/liveDatasets.ts`, lists every nightly dataset (satellites now). Each is published as dated, never-overwritten files plus a small pointer; the app reads the pointer (`no-cache`) and then the file it names.

```
data/live/v1/<id>.json                       pointer: { date, builtAt, files: name → key }; no-cache
data/live/v1/files/<id>/<stamp>/<name>      dated file (stamp = build UTC to the minute, e.g. 2026-11-13T0423Z, so a rerun never overwrites); immutable, a year's max-age
```

`.github/workflows/live-datasets.yml` runs every day at 04:23 UTC (and on demand from the Actions tab). Its `plan` job turns the registry into a matrix (`npm run live-matrix`); each row calls the reusable `live-dataset.yml` with `fail-fast: false`, so one failing dataset does not stop the others. That workflow has two jobs: `build` runs the row's npm script (it exits non-zero on bad data, so an outage never reaches R2) and `npm run live-publish-list -- <id>`, which writes `publish.json` (dated files first, pointer last); `upload` has no checkout and no npm, so no install script shares a runner with the key, and `aws s3 cp`s each entry over R2's S3 API (gzipped where the registry says so). The pointer moves only after its files are up. The `v1/` folder is the version gate, and the files stay out of `syncR2.ts` and the manifest on purpose.

The workflows need three repository secrets: `R2_ACCESS_KEY_ID` and `R2_SECRET_ACCESS_KEY` from an R2 API token (R2 → Manage API tokens) with **Object Read & Write** on `cosmomap-data` only, made for these workflows alone so revoking it touches nothing else, and `CLOUDFLARE_ACCOUNT_ID` for the endpoint. It uses the S3 API rather than wrangler because the REST API's only R2 permission, Workers R2 Storage Edit, covers every bucket in the account. A failed run shows in the Actions tab and GitHub's failure email.

Dated files pile up, so expire them once, by hand: `npx wrangler r2 bucket lifecycle add cosmomap-data live-files-expire-30d data/live/v1/files/ --expire-days 30`.

Right after merging, dispatch "Live datasets" (Actions tab, or `gh workflow run live-datasets.yml`): until its first run the pointer 404s and production shows no satellites.

The old `data/satellite-catalog/v1/satellites.satg` is no longer written. Tabs opened before the switch fade it out after 14 days; delete the key after that.

### Site media (`data/site/` prefix)

The website's hero film (`npm run site:media`, see `tools/site/README.md`) is one versioned file, `public/data/site/<videoFile>` (the name is `HERO_MEDIA.videoFile` in `tools/site/heroMediaPlan.ts`), served at `${VITE_DATA_BASE_URL}/data/site/<videoFile>`; the site reads the same variable the app does. It stays outside `syncR2.ts` on purpose: the sync would need a new collector and an `.mp4` content type in `uploadViaWrangler.ts`, and the file is neither hashed nor in the data manifest, so a group row would not be "one clean row". Upload it by hand, with the S3 credentials above, after each `site:media` run that changes the file:

```
bash tools/deploy/uploadSiteMedia.sh   # reads the three Keychain entries, runs the rclone copyto below, prints the live HEAD status
rclone copyto public/data/site/earth-to-universe-v1.mp4 r2:cosmomap-data/data/site/earth-to-universe-v1.mp4 --header-upload "Content-Type: video/mp4" --header-upload "Cache-Control: public, max-age=31536000, immutable"
```

The name carries a version because the object is `immutable` and never purged: new bytes mean a new name, never an overwrite. Until the file is uploaded the page falls back to its poster. The data manifest's drift guard ignores `public/data/site/` (`allowDataFile` is an allow-list and names nothing there), so neither `build-data-manifest` nor `sync-r2` sees it.

The press kit (`npm run site:press-kit`, see `tools/site/README.md`) goes up the same way, `bash tools/deploy/uploadSiteMedia.sh public/data/site/skymap-press-kit.zip`, to `data/site/skymap-press-kit.zip`. Its name is fixed, because the About page and anyone who copied the link point at it, so it is not `immutable`: the script gives a `.zip` `Cache-Control: public, max-age=3600` and `Content-Type: application/zip`, and a new kit reaches visitors within the hour with no purge. Upload it after each run, in the same change that commits the run's `packages/website/src/data/pressKit.json`, the size the page prints.

### Opening the contact form

The website's form on `/domes/` posts to `POST /api/contact`, a route of the existing Worker (`src/worker.ts`, handler `src/services/worker/handleContact.ts`). It is **closed until you configure it**: while any of the four values below is missing the route answers `503 {"error":"not_configured"}` and does nothing else, and the site build shows "Contact opens soon" instead of the form until both site values are set. Every other request, and any other method on that path, goes to the static assets as before (`run_worker_first = ["/api/contact"]` in `wrangler.toml` only makes the Worker see that path; a `GET` there still gets the SPA fallback). The path is root-absolute and independent of the site's base, so the later move of the site to the root changes nothing here.

What it does: checks `Origin` is the page's own origin, the content type is JSON, the body is at most 16 KB and each field within its cap (`src/data/worker/contactConfig.ts`), answers `200` without sending when the honeypot `website` is filled, verifies the Turnstile token with `siteverify`, then sends one plain-text email (`Reply-To` the visitor, `From` your own address) through the `send_email` binding. Statuses: 200 sent · 400 a field is invalid (the body names it) · 403 wrong `Origin` or spam check failed · 413 body too large · 415 not JSON · 502 Turnstile unreachable or the email provider refused · 503 not configured. It stores nothing (no KV, no D1) and logs only the provider's error code. There is no rate limit of its own (it would need new infrastructure); Turnstile is the guard, and a dashboard rate-limiting rule on `POST /api/contact` can be added later without a code change.

Steps, in order (each is yours; nothing here has been done):

1. **Email Routing and a verified destination.** Dashboard → the `rulkens.com` zone → Email → Email Routing → enable it, then add your own inbox as a destination address and click the link in the verification mail. A Worker may send only to a verified destination.
2. **Email sending for the sender domain.** Dashboard → Compute → Email Service → Email Sending → Onboard Domain, and pick the domain (or a subdomain) the sender address will be on; Cloudflare adds the SPF, DKIM and DMARC records. The sender must be on an onboarded domain or the binding refuses with `E_SENDER_NOT_VERIFIED` (a `502` from the endpoint).
3. **Turnstile widget.** Dashboard → Turnstile → Add widget; hostnames `cosmomap.org` (add `localhost` only while testing); mode Managed. Keep the **site key** (public) and the **secret key**.
4. **The binding.** Add to `wrangler.toml` (the Git deploy treats that file as the source of truth for bindings, so a binding added only in the dashboard can be dropped by the next deploy):

   ```toml
   [[send_email]]
   name = "CONTACT_EMAIL"
   ```

5. **Three secrets** (never `[vars]`, never the repo): `npx wrangler secret put CONTACT_TO` (your inbox, the verified destination), `npx wrangler secret put CONTACT_FROM` (the sender address on the onboarded domain), `npx wrangler secret put TURNSTILE_SECRET_KEY`. Secrets survive deploys.
6. **The two site values**, as build variables of the Cloudflare project: `SKYMAP_CONTACT_ENDPOINT=/api/contact` and `SKYMAP_TURNSTILE_SITE_KEY=<the site key>`. Both are public, and the form is rendered only when both are set. They are read at build time, so push (or retrigger a build) after setting them. If the domes page still says "Contact opens soon" after that build, the values did not reach `process.env` of the build; `.gitignore` records a case where dashboard variables did not.
7. **Check `/privacy/` after that build.** The same `CONTACT_ENDPOINT` adds the "Contact form" row (fact `privacy-contact-form` in `packages/website/src/data/privacyFacts.ts`: the Turnstile request to `challenges.cloudflare.com` and what the email carries). Read it against what the form now does, and add how long the emails are kept in your inbox, which the form's own note promises the page says.

Test before step 6 with `npx wrangler dev` (default port 8787) and a git-ignored `.dev.vars` file holding `CONTACT_TO`, `CONTACT_FROM` and `TURNSTILE_SECRET_KEY`. `wrangler dev` simulates `send_email`: it prints the message and writes its text under `.wrangler/` instead of sending (add `remote = true` to the binding to send for real). Turnstile's documented test secrets work with any token: `1x0000000000000000000000000000000AA` always passes, `2x0000000000000000000000000000000AA` always fails (site key for the widget: `1x00000000000000000000AA`).

```
curl -i -X POST http://localhost:8787/api/contact -H 'Origin: http://localhost:8787' -H 'Content-Type: application/json' -d '{"name":"Ada","organisation":"Wisdome","email":"ada@example.org","message":"A dome.","website":"","token":"x"}'
```

To close the form again, delete any one secret (`npx wrangler secret delete CONTACT_TO`) and unset the site values; the endpoint answers 503 and the page shows its closed state.

### Old hosts

The `skymap` Worker (`skymap.rulkens.com`) and the `skymap-data` bucket (`skymap-data.rulkens.com`) serve a frozen copy of the last pre-rename build. Nothing deploys or syncs to them. Cloudflare can't rename either, so the new names are new resources. Retiring them is two redirect rules and two deletions, see [the backlog item](backlog/2026-12-21-retire-skymap-hosts.md).

### Cache-Control + CORS

- **Cache:** shell via `public/_headers` (JS/CSS/WGSL/WASM `max-age=31536000, immutable`; famous WebPs `max-age=86400`) — these rules are belt-and-braces that only reach `public/data/` under a local `vite preview`; production data bytes come from R2, whose cache policy is set independently by `buildGroups()`. R2 objects get their `Cache-Control` per group from `buildGroups()` in `syncR2.ts`: every hashed data file (the five binary families under `public/data/` plus the root JSON) is `immutable, max-age=31536000` and never purged — the content hash invalidates a stale file, not the cache header. `manifest.json` is the one exception: `no-cache`, purged on every sync, and uploaded **last** so it never names a file the run hasn't finished uploading. Famous/hi-res images, planet textures, and every surface-tile manifest keep `max-age=86400`; the surface-tile bodies stay `immutable` (their own `<manifestKey>/vN` epoch, see above). `Mesh sources` is `no-cache` too but never purged: an edited `.blend` is re-saved under the same key, so an `immutable` header would hand a restore the pre-edit bytes. A purge must name each CORS origin: the CDN caches one copy per `Origin` header, and a bare-URL purge misses the copy the page fetches (`purgeFileEntries.ts` expands every URL over the `r2Cors.json` origins).
- **CORS:** one R2 rule allows `GET`/`HEAD` from `cosmomap.org`, `cosmomap.rulkens.workers.dev`, the Workers branch and commit previews (`*-cosmomap.rulkens.workers.dev`, one wildcard pattern), and `localhost:5173`; re-apply with `npm run r2-cors` (`tools/deploy/r2Cors.json`). A preview origin missing from the rule loads the shell but no data: the browser blocks every R2 fetch. The CDN purge names only the exact origins, so a preview's cached copy of a non-immutable file ages out on its TTL.

### Wire compression + edge cache

`uploadViaWrangler.ts` gzips a group's files before the `wrangler r2 object put` when the group's `gzipOnWire` is set, uploading with `--content-encoding gzip` so R2 stores the compressed bytes; `DATA_FAMILIES` (`tools/deploy/r2/dataFamilies.ts`) plus each other group's `gzipOnWire` in `buildGroups()` are the source of truth for which files qualify (and why the `false` families are excluded) — read them rather than trusting a file list here. Compression is transparent end to end: the browser's `fetch` decodes `Content-Encoding: gzip` automatically before the app ever sees the bytes, so `dataUrl()`/`fetchWithProgress`/the parsers are all unchanged. Local dev is unaffected too — Vite serves `public/data/*` uncompressed, so nothing here has a dev-vs-prod branch to keep in sync.

Because the stored bytes for eligible files change (gzip compressed vs. raw), `tools/deploy/r2/localUploadHash.ts` hashes the same gzipped bytes for the ETag comparison `syncGroup.ts` uses to skip unchanged files — see its docblock. One consequence: **the first `sync-r2` run after this ships will re-upload every eligible file once** (its stored ETag was hashed from the old raw bytes, so every comparison mismatches). This is expected and one-time; subsequent runs skip normally again.

**Edge caching.** `data.cosmomap.org` edge-caches data files: `.bin`, `.json`, `.idx` and `.pack` come back MISS on the first request and HIT (or REVALIDATED) after. A Range request on a raw object answers 206 from the cache. On a cold miss the edge streams the whole object in before it serves later offsets, at about 65 MB/s. That is why surface-tile parts are capped at 16 MiB: measured 2026-11-05, 8 concurrent cold reads into one part took up to 0.85 s, against 2.44 s with 64 MiB parts.

**Volume bricks are Range-read raw and immutable by content hash.** The density volumes' level 0 ships as brick archives (`volume-pyramid/v2/<id>.<fmt>.L0.idx` plus `.L0.p<N>.pack`, [DATA.md](DATA.md), "Cosmic-web volumes"). The packs are their own `volume-bricks` family with `gzipOnWire: false`: the app reads one brick per single-span Range request, `Content-Encoding` would break the byte offsets, and each brick is already a gzip member. The small `.L0.idx` rides the `volume-pyramid` family, gzipped on the wire like the sidecars. Both are hashed by `build-data-manifest`, so a re-bake writes new names and no published pack changes: the immutability the surface-tile archives enforce with `refuseOverwrite` comes free. Parts are capped at 16 MiB for the cold-miss reason above. The bricks can only be built on the owner's machine (their native `_d1.npy` inputs are not on R2), so sync from that machine: a manifest written anywhere else names no bricks, the app then draws the volumes without their detail region, and the offline inventory lists no packs. The kiosk's local server answers the same single-span Range with 206 ([DESKTOP.md](DESKTOP.md)).
