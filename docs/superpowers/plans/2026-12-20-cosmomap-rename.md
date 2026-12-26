# CosmoMap rename

Skymap becomes **CosmoMap**. The website moves to `cosmomap.org`, the app to `cosmomap.org/app`
and the data to `data.cosmomap.org`. `cosmomap.app` redirects to the app. Until a clean cut,
`cosmomap.org` runs as a staging site beside the untouched production host.

No separate spec: a rename adds no behaviour. The owner's rulings (2026-12-20/21) stand in for one:

| Ruling | Value |
| --- | --- |
| Display name | `CosmoMap`; identifiers `cosmomap` (kebab, dot keys), `CosmoMap` (PascalCase types), `cosmoMap` (camelCase symbols) |
| Hosts | site `https://cosmomap.org/`, app `https://cosmomap.org/app/`, data `https://data.cosmomap.org`; `cosmomap.app/*` → 301 → `cosmomap.org/app/*` |
| Staging | branch `cosmomap-staging` (draft PR #1231) deploys to `cosmomap.org` through the Worker `cosmomap`; `skymap.rulkens.com` keeps deploying `main` unchanged; the owner asks for `main` → staging merges |
| Staging privacy | public but unlisted: a Cloudflare response-header rule `X-Robots-Tag: noindex` on the `cosmomap.org` zone, deleted at the cut |
| Staging data | `data.cosmomap.org` is a second custom domain on the existing `skymap-data` bucket; one bucket, no copy, also after the cut |
| Depth | every live identifier, in one sweep, on the staging branch now |
| Browser storage | keys renamed, no migration (the new origin starts empty anyway) |
| Desktop | `appId` → `org.cosmomap.app`, `productName` → `CosmoMap`; installed kiosks re-mirror |
| Docs history | `*/completed/`, `docs/research/`, `docs/grill-sessions/` stay as written |
| GitHub | `rulkens/skymap` → `rulkens/cosmomap` at the cut (stars, issues, forks and redirects carry over) |
| Analytics | Counterscale `siteId` → `cosmomap`: cosmomap.org counts as its own series from staging on; `skymap` history stays as it was |
| Wordmark | the ringed o (round 2, variant A); code and shots in `.superpowers/sdd/2026-12-20-cosmomap-rename/wordmark/` |

## Ground preparation

**One prep: the app moves to `/app`.** The site's live mode was built for this (`packages/website/src/data/site.ts`,
`appLink.ts`). Without the move, the chosen layout cannot exist. It is the first commit on the staging branch.

**Why staging needs no host-branching code.** Cloudflare's Git integration builds whichever Worker a
repo is connected to and ignores `name` in `wrangler.toml` (the first PR preview built into `skymap`).
So two Workers, each connected to one branch, give two sites from one repo: `skymap` ← `main`,
`cosmomap` ← `cosmomap-staging`. Nothing in the code branches on host.

**Known next: path deep links.** The owner wants `cosmomap.org/app/mars/`-style links in place of
`#focus=…` hashes (not designed here; backlog item `2026-12-21-path-deep-links`). Two constraints for
this plan: (1) don't add anything that assumes `/app/` is the only app document (the `404-page`
setting in `wrangler.toml` and the desktop's `resolveAppPath` will need an `/app/*` → app fallback);
(2) once paths exist, the app translates an old `#focus=…` address itself (see "The cut").

## Owner steps for staging (dashboard)

The implementer lists these in the staging PR body and runs none of them. Steps 1–5 were done on
2026-12-26 (the Worker's first deploys were `wrangler deploy` by hand); 6 and 7 are open.

1. Register `cosmomap.app`; add `cosmomap.org` and `cosmomap.app` as zones on Cloudflare.
2. Attach `data.cosmomap.org` as a second custom domain on the existing `skymap-data` bucket.
3. `npm run r2-cors` from the staging checkout: one rule on `skymap-data` allowing both the old and the new origins.
4. Create the Worker `cosmomap` connected to this repo with production branch `cosmomap-staging`
   (Workers → Create → Import a repository); attach `cosmomap.org` to it. Leave `skymap` connected to `main`.
5. Response-header rule on the `cosmomap.org` zone: `X-Robots-Tag: noindex` on every response.
6. The contact form, whenever it is wanted: it was never opened on `skymap.rulkens.com` either (the
   domes page shows a mail link), so nothing is copied over; DEPLOY.md's contact form steps apply in
   full. Email Routing on the new `cosmomap.org` zone is safe (no Proton MX there, unlike `rulkens.com`).
7. Redirect rule on the `cosmomap.app` zone: `https://cosmomap.app/*` → `https://cosmomap.org/app/${1}`, 301, query kept.

## The cut

Owner's rulings, 2026-12-26: the cut comes **before** path deep links, which then land as normal PRs into `main`.
There are no installed kiosks. The bucket stays `skymap-data` behind `data.cosmomap.org`: visitors never see its name.

**No redirect page is needed.** A browser keeps everything after the `#` across a 301 or 302 (checked with
`cosmomap.app/?dome#focus=…`), so rules alone carry the old links over. Path deep links must therefore teach the
app to translate a `#focus=…` address, for old links and for those shared after the cut.

### Before the day

- [x] Owner tried staging (2026-12-26).
- [ ] Owner: `http://cosmomap.org` answers 200 instead of redirecting, and WebGPU needs https. Turn on Always Use
      HTTPS, or add a redirect rule `http://*` → `https://${1}`.
- [ ] Owner: upload the press kit (`data/site/cosmomap-press-kit.zip` answers 404 on `data.cosmomap.org`).
- [ ] Nearly finished PRs land first. Every other branch merges `main` afterwards and resolves the rename.

### The day (no other merge to `main` until step 5 is checked)

Steps 3 to 5 belong to one day: the frozen old site reads the same bucket, so the next data format bump breaks it.

1. Merge `main` into `cosmomap-staging`; CI green; staging checked once more.
2. Owner: disconnect the `skymap` Worker's Git build (the old site freezes as it is), then set the `cosmomap`
   Worker's production branch to `main`. In this order, the merge itself starts the right build and only that one.
3. Merge #1231 into `main` on the owner's word. Check that the build deployed `cosmomap.org`: the site, `/app/`,
   a `#focus=` link, data from `data.cosmomap.org`.
4. Owner: delete the `noindex` header rule on the `cosmomap.org` zone.
5. Owner: redirect rules on `skymap.rulkens.com`, first match wins, query kept, **302**:

   | From | To |
   | --- | --- |
   | `/home/*` | `https://cosmomap.org/*` |
   | `/galaxy/*`, `/mcpm/*`, `/flow/*` | the same path on `https://cosmomap.org` |
   | everything else | `https://cosmomap.org/app/` |

   The old app answered on every other path, so the last rule sends them all to the app.

**Way back:** delete the rules. The old site is still there, as it was at step 2.

### The days after

6. Rename the GitHub repo to `rulkens/cosmomap`; `git remote set-url` in each checkout; check that a push still starts
   a Cloudflare build. In the same change, `github.com/rulkens/skymap` → `github.com/rulkens/cosmomap` in code and
   docs, and drop that allowance from Task 9's guard (a new-name link would 404 before the rename).
7. Cut a release (`/release`) so Zenodo mints a version under the new title; check that its GitHub integration ran.
8. Add `cosmomap.org` to Google Search Console and submit the sitemap.
9. After some quiet days: the redirects become 301. DEPLOY.md's "Staging until the cut" section goes, with the old
   origins in `r2Cors.json`.
10. Later: delete the `skymap` Worker and take `skymap-data.rulkens.com` off the bucket.

---

## Staging, part 1: hosts and infra

### Task 1: app served under `/app`

**Files:** `vite.config.ts`, `src/worker.ts`, `public/_headers`, `tools/utils/io/toolPages.ts`,
`packages/website/src/data/appLink.ts`, `packages/website/src/data/site.ts`, `packages/website/astro.config.mjs`,
the ~28 root-absolute fetches in `src/` and `packages/shared/src` (`git grep -nE "['\"\`]/(images|fonts|data|lut)/" -- src packages/shared/src`),
`packages/desktop/src/control/shell/data/siteAddress.ts`, `packages/desktop/src/main/menu/data/docsBase.ts`, `tools/shot/`, `tools/perf/`, `tools/phone/`, `tools/record/`
**review: yes** (boot path, URL parsing order, a landmine memory: URL boot order)

Contract:

- The app's HTML entry is served at `/app/`; `/app` without a slash answers 301 → `/app/`. Query and hash reach the app unchanged.
- Shared root statics (`/fonts`, `/favicon.svg`, `/og-image.jpg`, `/images/featured`, `/lut`) stay root-absolute and keep resolving from both the site and `/app/`.
- The tool pages stay where they are (`/galaxy/`, `/mcpm/`, `/flow/`). `toolPages.website` goes away: in live mode the site owns `/`.
- `SITE_MODE` defaults to `live`; `preview` stays only if a test still needs it, otherwise delete the switch (`SKYMAP_SITE_MODE`) and its test.
- `APP_BASE = '/app/'`.
- Dev keeps working: `npm run dev` serves the app at `localhost:5173/app/`, and `/` redirects there in dev only.

Steps:

- [ ] Read DEPLOY.md lines 26-32 (tool pages, site mode) and the URL boot-order landmine in `project_shipped_landmines.md` first.
- [ ] Move the base path. Every tool that opens a deep link (`npm run shot`, `perf`, `phone`, `record-tour`, `capture-featured`) builds it through one helper; find it and change it there, not per tool.
- [ ] Test `the worker redirects /app to /app/ and keeps query and hash` in the worker's test file. Its routing can break silently; nothing else covers it.
- [ ] Update `tests/packages/website/siteMode.test.ts` to the new default, or delete it with the switch.
- [ ] Visual check: `npm run shot -- '/app/#focus=body-earth'` and the site root; both render.
- [ ] Commit (prep, its own commit).

### Task 2: new hosts in code and config

**Files:** `wrangler.toml`, `tools/deploy/syncR2.ts`, `tools/deploy/r2Cors.json`, `tools/deploy/r2-static/robots.txt`,
`tools/deploy/r2/collectExtraFiles.ts`, `.github/workflows/live-dataset.yml`, `.env.example` (if it names a host),
`packages/website/src/data/site.ts` (`SITE_ORIGIN`), `public/robots.txt`, `public/sitemap.xml`, `public/llms.txt`,
`public/remote.webmanifest`, every live file `git grep -l "skymap\(-data\)\?\.rulkens\.com"` lists outside docs history

Contract:

- `wrangler.toml`: `name = "cosmomap"`; `VITE_DATA_BASE_URL = "https://data.cosmomap.org"` (replace the `r2.dev` URL).
- `syncR2.ts`: `BUCKET = 'cosmomap-data'`; the purge names `data.cosmomap.org`.
- CORS on `cosmomap-data` allows `GET`/`HEAD` from `https://cosmomap.org`, `cosmomap.rulkens.workers.dev`, `*-cosmomap.rulkens.workers.dev` and `localhost:5173`.
- `SITE_ORIGIN = 'https://cosmomap.org'`. Canonical links, sitemap and `llms.txt` name `cosmomap.org` only.
- No code mentions `skymap.rulkens.com` or `skymap-data.rulkens.com` afterwards, except DEPLOY.md's "old hosts" paragraph (Task 3).

Steps:

- [ ] Replace each host; no new test (constant plumbing).
- [ ] `npm run r2-cors` is the owner's call (it writes to R2): list it in the PR body, don't run it.
- [ ] Commit.

### Task 3: deploy docs

**Files:** `docs/DEPLOY.md`, `docs/DESKTOP.md` (offline mirror host), `README.md` (live link only)

- [ ] DEPLOY.md: new hosts, bucket and Worker names throughout. Add one short "Old hosts" paragraph: the frozen `skymap` Worker and `skymap-data` bucket, that nothing deploys or syncs to them, and that retiring them is two redirect rules and two deletions.
- [ ] Commit; the staging PR body carries the owner steps (above) as a checklist.

---

## Staging, part 2: names in code and docs

On `cosmomap-staging`, after part 1. Everything here is mechanical; the risk is a half-rename, so
Task 9 makes a test enforce completion. Each owner-requested `main` merge re-runs that test.

### Task 4: file and symbol renames

**Files:** the files below and everything that imports them.

- [ ] Files, one `move-files` call (`--dry` first; exit 1 = findings written, fix each, don't re-run):

```bash
npm run move-files -- \
  src/@types/automation/SkymapHook.d.ts src/@types/automation/CosmoMapHook.d.ts \
  src/@types/automation/SkymapWindow.d.ts src/@types/automation/CosmoMapWindow.d.ts \
  src/@types/automation/skymapProjectRoot.d.ts src/@types/automation/cosmoMapProjectRoot.d.ts \
  src/@types/recorder/SkymapRecorderHook.d.ts src/@types/recorder/CosmoMapRecorderHook.d.ts \
  src/state/perf/@types/SkymapPerfHook.d.ts src/state/perf/@types/CosmoMapPerfHook.d.ts \
  src/state/automation/installSkymapHook.ts src/state/automation/installCosmoMapHook.ts \
  tests/state/automation/installSkymapHook.test.ts tests/state/automation/installCosmoMapHook.test.ts \
  packages/website/src/utils/skymapIcon.ts packages/website/src/utils/cosmoMapIcon.ts \
  packages/desktop/src/control/shell/@types/SkymapControlGlobal.d.ts packages/desktop/src/control/shell/@types/CosmoMapControlGlobal.d.ts \
  tools/dev/skymap-tmux.sh tools/dev/cosmomap-tmux.sh \
  tools/dev/skymap-wt-clean.sh tools/dev/cosmomap-wt-clean.sh \
  tools/dev/skymap-wt-ensure.sh tools/dev/cosmomap-wt-ensure.sh
```

- [ ] Symbols: `npm run refactor -- rename` for each exported `Skymap*` / `skymap*` symbol (find them with `git grep -nE "\b(Skymap|skymap)[A-Z][A-Za-z]*\b" -- src packages tools tests`). Never sed over TS.
- [ ] Commit.

### Task 5: runtime names

**Files:** every live file that `git grep -il skymap -- src packages tools tests index.html vite.config.ts package.json` lists after Task 4

| Old | New |
| --- | --- |
| `window.__skymap`, `__skymapPerf`, `__skymapRecorder`, `window.skymapControl` | `window.__cosmomap`, `__cosmomapPerf`, `__cosmomapRecorder`, `window.cosmomapControl` |
| `__SKYMAP_PROJECT_ROOT__` | `__COSMOMAP_PROJECT_ROOT__` |
| `SKYMAP_HTTPS`, `SKYMAP_DATA_DIR`, `SKYMAP_CONTACT_ENDPOINT`, `SKYMAP_TURNSTILE_SITE_KEY` | `COSMOMAP_…` |
| `skymap.splash.seenVersion`, `skymap.cameraControls.v1`, `skymap.remote.redLight`, `skymap.*` events (`skymap.ready`, `skymap.settled`, `skymap.nextFrame`, `skymap.dispatch`) | `cosmomap.…` |
| CSS classes `skymap-grab`, `skymap-grabbing`, `skymap-drag-edge` | `cosmomap-…` |
| Keychain services `skymap-r2-*`, `skymap-cloudflare-*`, `skymap-datafor*` | `cosmomap-…` |
| `@skymap/*` workspace packages; root `"name": "skymap"` | `@cosmomap/*`; `"cosmomap"` |
| `appId: com.rulkens.skymap`, `productName: Skymap` | `org.cosmomap.app`, `CosmoMap` |
| `skymap-press-kit.zip` | `cosmomap-press-kit.zip` (the frozen old host keeps the old file) |

- [ ] Rename by the table. Package renames change `package-lock.json`: run `npm install`, commit the lock.
- [ ] Keychain: the PR body carries a one-off command per item for the owner (`security find-generic-password -w -s <old>` piped into `add-generic-password -s <new>`). No code migrates them.
- [ ] Tools that read `SKYMAP_HTTPS` from the owner's shell: say the new name in the PR body.
- [ ] Commit.

### Task 6: new wordmark (the ringed o)

**Files:** `packages/website/src/components/shared/text/Wordmark/Wordmark.tsx`, `Wordmark.module.css`, `packages/website/src/data/wordmarkDrawing.ts` (the ring geometry the press kit shares),
the press kit's logo files (`tools/site/`, `npm run site:press-kit`), the desktop brand page (`packages/desktop/src/brand/`)

Today's mark is "skymap" with the **y**'s tail running on as a trajectory (`Wordmark.tsx:1-5`, `TRAIL` measured off
the set word). "cosmomap" has no y, so the drawing does not carry over. The square icon (the Void mark,
`cosmoMapIcon.ts` after Task 4) holds no letters and stays.

- [ ] Build the owner's pick, the ringed o (variant A): code and shots in
      `.superpowers/sdd/2026-12-20-cosmomap-rename/wordmark/` (`a-ringed.tsx.txt`, `common.constants.ts`, `pos.mjs`
      measures the glyphs). Fix its one flaw: the ring's tips touch the neighbouring m stems at hero size.
      `aria-label="CosmoMap"`.
- [ ] Regenerate the press kit logos (`npm run site:press-kit`) and the desktop bitmaps (`npm run brand -w packages/desktop`).
- [ ] Visual check: nav, footer, hero, desktop and mobile; one dash check per section.
- [ ] Commit.

### Task 7: brand copy and citation

**Files:** `index.html`, `CITATION.cff`, `ATTRIBUTIONS.md`, `public/llms.txt`, app and site copy (`git grep -n "Skymap" -- src packages`), `packages/desktop/` brand page and installers, `README.md`

- [ ] `Skymap` → `CosmoMap` in every user-facing string. Copy rules: `docs/superpowers/conventions/ui-ux.md`.
- [ ] `CITATION.cff`: title `'CosmoMap: Interactive WebGPU explorer for galaxy catalogs'`, `url`/`repository-code` → `https://github.com/rulkens/cosmomap`. The DOI stays (Zenodo's concept DOI carries the new title on the next release).
- [ ] The site's `Organization` / `SoftwareApplication` JSON-LD gains `sameAs` for GitHub and Zenodo if it lacks them (one entity for AI answers).
- [ ] Desktop: `npm run brand -w packages/desktop` regenerates the icons and installer bitmaps with the new name.
- [ ] Visual check: app splash, site header, desktop control page.
- [ ] Commit.

### Task 8: live docs and agent config

**Files:** `CLAUDE.md`, `README.md`, `docs/*.md` (top level), `docs/BACKLOG.md`, `docs/backlog/`, `docs/adrs/`, `docs/superpowers/conventions/`, active plans and specs, `.claude/` (rules, skills, `refactor-ground.md`), `tools/**/README.md`

- [ ] Rename in live docs. Leave `*/completed/`, `docs/research/`, `docs/grill-sessions/`, `docs/powers-of-ten/` and ADR bodies alone (history); an ADR's title keeps its old name.
- [ ] Commit.

### Task 9: guard against a half-rename

**Files:** `tests/conventions/noSkymapName.test.ts` (new)

- [ ] Test `no live file names skymap`: `git ls-files` minus the history folders above, minus `package-lock.json`, minus DEPLOY.md's "Old hosts" paragraph (allow it by exact line), grep `/skymap/i`; asserts zero hits and prints the offenders. It fails on the bug this effort is most likely to leave: a stray old name.
- [ ] Commit.

### Task 10: staging data wiring

**Files:** `tools/deploy/syncR2.ts`, `package.json` (`r2-cors`), `tools/deploy/r2Cors.json`, `docs/DEPLOY.md`

Part 1 renamed the bucket in code to `cosmomap-data`; until the cut there is one bucket, `skymap-data`.

- [ ] `BUCKET` and the `r2-cors` script name `skymap-data` again; `r2Cors.json` allows the old origins
      (`skymap.rulkens.com`, `skymap.rulkens.workers.dev`, `*-skymap.rulkens.workers.dev`) and the new ones.
- [ ] DEPLOY.md: replace the "Old hosts" section with a short "Staging until the cut" section (two Workers,
      one bucket, the noindex rule) that points at this plan's cut checklist. Delete the backlog item
      `2026-12-21-retire-skymap-hosts` and its index line: the cut checklist above replaces it.
- [ ] The bucket keeps this name (ruling of 2026-12-26); Task 9's guard allows `skymap-data` only in these files.
- [ ] Commit.

## Definition of Done

- `https://cosmomap.org/` serves the site with sitemap and robots (indexable from the cut on).
- `https://cosmomap.org/app/#focus=body-earth` opens the app on Earth; `/app` redirects to `/app/`.
- `https://cosmomap.app/anything?x=1` lands on `https://cosmomap.org/app/anything?x=1`.
- The app loads every catalog tier from `data.cosmomap.org` with no CORS error.
- Until the cut, `https://skymap.rulkens.com/#focus=body-earth` serves `main` unchanged; after it, the same link lands on `https://cosmomap.org/app/#focus=body-earth`.
- Until the cut, every `cosmomap.org` response carries `X-Robots-Tag: noindex`.
- The contact form on `/domes/` sends on `cosmomap.org`.
- The desktop app installs as CosmoMap and mirrors from `data.cosmomap.org`.
- The nav, footer, hero and press kit show the picked CosmoMap wordmark.
- `noSkymapName` passes.

**Out of scope:** path deep links (`/app/mars/`; backlog item `2026-12-21-path-deep-links`); renaming the local checkout folder, which moves the Claude
memory path; `skymap-private` (its outreach, scout and atlas links to the old host); social handles;
per-object text pages for search.
