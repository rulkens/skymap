# CosmoMap rename

Skymap becomes **CosmoMap**. The website moves to `cosmomap.org`, the app to `cosmomap.org/app`
and the data to `data.cosmomap.org`. `cosmomap.app` redirects to the app. The old hosts keep
serving a frozen copy for a while, then redirect.

No separate spec: a rename adds no behaviour. The owner's rulings (2026-12-20) stand in for one:

| Ruling | Value |
| --- | --- |
| Display name | `CosmoMap`; identifiers `cosmomap` (kebab, dot keys), `CosmoMap` (PascalCase types), `cosmoMap` (camelCase symbols) |
| Hosts | site `https://cosmomap.org/`, app `https://cosmomap.org/app/`, data `https://data.cosmomap.org`; `cosmomap.app/*` → 301 → `cosmomap.org/app/*` |
| Old hosts | `skymap.rulkens.com` and `skymap-data.rulkens.com` serve in parallel for a while, frozen; 301s come later (out of scope) |
| Depth | every live identifier, in one sweep |
| Browser storage | keys renamed, no migration (the new origin starts empty anyway) |
| Desktop | `appId` → `org.cosmomap.app`, `productName` → `CosmoMap`; installed kiosks re-mirror |
| Docs history | `*/completed/`, `docs/research/`, `docs/grill-sessions/` stay as written |
| GitHub | `rulkens/skymap` → `rulkens/cosmomap` (stars, issues, forks and redirects carry over) |
| Landing | PR 1 hosts and infra; PR 2 names in code and docs |

## Ground preparation

**One prep: the app moves to `/app`.** The site's live mode was built for this (`packages/website/src/data/site.ts:1-15`,
`appLink.ts:1-2`). It needs `SITE_MODE=live` to write the site at the root of `dist/`, and the app
to stop owning `/`. Without the move, the chosen layout cannot exist. It lands as the first commits of PR 1.

**Why "frozen parallel" needs no code.** Cloudflare can't rename a Worker or an R2 bucket. A new
`name` in `wrangler.toml` deploys a new Worker (`cosmomap`), and syncs go to a new bucket
(`cosmomap-data`). The old Worker `skymap` keeps its last deploy on `skymap.rulkens.com`, reading
the old bucket on `skymap-data.rulkens.com`. Old deep links like `/#focus=…` at the root keep
working there because that build predates the move. Nothing branches on host.

## Owner steps (dashboard, before PR 1 merges)

These need the owner's accounts. The implementer lists them in the PR body and runs none of them.

1. Register `cosmomap.app`; add `cosmomap.org` and `cosmomap.app` as zones on Cloudflare.
2. Create the R2 bucket `cosmomap-data`; attach `data.cosmomap.org` as its custom domain.
3. Copy the old bucket server-side: `rclone copy r2:skymap-data r2:cosmomap-data --checksum`
   (DEPLOY.md's S3 credentials; R2 to R2, no download). Re-apply both lifecycle rules on the new bucket
   (`films/` 90 d, `data/live/v1/files/` 30 d; the commands are in DEPLOY.md, with the new bucket name).
4. New R2 API token, Object Read & Write on `cosmomap-data` only; replace the repo secrets
   `R2_ACCESS_KEY_ID` / `R2_SECRET_ACCESS_KEY` and the matching Keychain items.
5. Turnstile widget hostnames: add `cosmomap.org`. Contact email: Email Routing on the new
   `cosmomap.org` zone is safe (no Proton MX there, unlike `rulkens.com`).
6. Redirect rule on the `cosmomap.app` zone: `https://cosmomap.app/*` → `https://cosmomap.org/app/${1}`, 301, query kept.
7. After the first `cosmomap` Worker deploy: attach `cosmomap.org` to it (Workers → cosmomap →
   Domains & Routes), as done by hand for astroscout.

---

## PR 1: hosts and infra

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
- [ ] Commit; open PR 1 with the owner steps (above) as a checklist in the body.

---

## PR 2: names in code and docs

Runs after PR 1 merges, in a fresh worktree from `origin/main`. Everything here is mechanical; the
risk is a half-rename, so the last task makes a test enforce completion.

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

### Task 6: new wordmark (design; the owner picks)

**Files:** `packages/website/src/components/shared/text/Wordmark/Wordmark.tsx`, `Wordmark.constants.ts`, `Wordmark.module.css`,
the press kit's logo files (`tools/site/`, `npm run site:press-kit`), the desktop brand page (`packages/desktop/src/brand/`)

Today's mark is "skymap" with the **y**'s tail running on as a trajectory (`Wordmark.tsx:1-5`, `TRAIL` measured off
the set word). "cosmomap" has no y, so the drawing does not carry over. The square icon (the Void mark,
`cosmoMapIcon.ts` after Task 4) holds no letters and stays.

- [ ] Shoot 3-4 options in the real nav, footer and hero with `npm run mock` (site-restyle's critique rules apply),
      e.g. the trail leaving the final p, an orbit through the two o's, the trail from the c. Send them as one dash
      choice with images; the owner picks.
- [ ] Build the picked one: re-measure `TRAIL` and `VIEW_BOX` off the new word; `aria-label="CosmoMap"`.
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
- [ ] Commit; open PR 2.

### After PR 2 merges (owner)

- Rename the GitHub repo to `rulkens/cosmomap`; `git remote set-url origin https://github.com/rulkens/cosmomap.git` in each checkout.
- Cut a release (`/release`) so Zenodo mints a version under the new title; check that the GitHub integration triggered.
- Desktop: build new installers; kiosks reinstall and re-mirror.

## Definition of Done

- `https://cosmomap.org/` serves the site, indexable, with sitemap and robots.
- `https://cosmomap.org/app/#focus=body-earth` opens the app on Earth; `/app` redirects to `/app/`.
- `https://cosmomap.app/anything?x=1` lands on `https://cosmomap.org/app/anything?x=1`.
- The app loads every catalog tier from `data.cosmomap.org` with no CORS error.
- `https://skymap.rulkens.com/#focus=body-earth` still opens the frozen app on Earth.
- The contact form on `/domes/` sends on `cosmomap.org`.
- The desktop app installs as CosmoMap and mirrors from `data.cosmomap.org`.
- The nav, footer, hero and press kit show the picked CosmoMap wordmark.
- `noSkymapName` passes.

**Out of scope:** retiring the old hosts (301 rules, deleting the `skymap` Worker and `skymap-data`
bucket: a backlog item filed with PR 1); renaming the local checkout folder, which moves the Claude
memory path; `skymap-private` (its outreach, scout and atlas links to the old host); social handles;
per-object text pages for search.
