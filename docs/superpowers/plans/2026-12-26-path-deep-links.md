# Path deep links Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task, under [`sdd-execution.md`](../conventions/sdd-execution.md). Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every place in the app gets a readable address, `cosmomap.org/app/mars/` instead of `/app/#focus=body-mars`, that search engines and AI assistants can read.

**Architecture:** One pure pair, `parseAddress` / `formatAddress`, turns "whatever follows `/app/`" into a value and back; the app, the website and the tools all go through it. A first PR builds that pair while addresses still use `#`; a second PR changes the spelling inside it, teaches the servers to answer `/app/…`, and writes one page per object after the website build.

**Tech Stack:** TypeScript, React, Redux Toolkit + typed-redux-saga, Vite, Astro, Cloudflare Workers with static assets, Electron, vitest.

**Spec:** [`2026-12-26-path-deep-links-design.md`](../specs/2026-12-26-path-deep-links-design.md)

> **On hold until the cut** (owner, 2026-12-26: switch to cosmomap.org first). Before Task 1 starts, update this plan and
> its spec: both PRs go into `main`; the app itself translates a `#focus=…` address into a path at boot, which replaces
> the old-link page (Task 11) and the rule that the app never reads a hash; no `ci.yml` change.

## Global Constraints

- **Two PRs, both into `cosmomap-staging`:** Part A on branch `path-links-prep`, then Part B on `path-links`. One worktree each. Merging needs the owner's word per PR.
- The query keys are `pose`, `t`, `orientation`, `film`, `layers`, in that order, values spelled as today.
- Every other query part is kept byte for byte (`?dome` stays `?dome`), after those keys.
- Object ids inside the app do not change.
- The new app never reads a `#focus=…` hash (Part B on). Only the old-link page (Task 11) knows that format.
- The loading screen (`#boot`) looks the same as today, on every address.
- No new copy about objects: texts come from data the repo already has.
- Move and rename with `npm run move-files -- <from> <to>` and `npm run refactor -- rename` (`.claude/skills/refactor/SKILL.md`), never `git mv` plus hand-edited imports. `.astro`, `.mdx` and path strings are not rewritten by it: fix those by hand.
- An address is written without a leading `/` or `/app/` everywhere in code: `mars/?t=…`.

## Review Focus

Inputs the spec implies and a person will meet, most likely first. Each has its test in the task named.

1. **A link a mail or chat app has encoded,** `?t=2020-12-21T18%3A00%3A00Z&pose=a%2C0%2C…`: opens that moment and camera (Task 7).
2. **Back pressed while a flight or a pending address write is still running:** ends at the place Back names, and the late write does not undo it (Task 8).
3. **`/app/Mars/`, `/app/mars` and `/app/mars//`:** all open Mars, and the address becomes `/app/mars/` (Task 7).
4. **Reload on an id with dots and commas,** `/app/pos@1.5,2.5,3/`: the app opens there, on every server (Tasks 6 and 7).
5. **A broken escape,** `/app/%E0%A4%A/`: opens home, no crash (Task 7).

---

# Part A: ground preparation (PR 1, `path-links-prep`)

Addresses keep the `#`. The one difference a visitor could notice: while a tour, exhibit or clip runs, the address no
longer also names the focus.

### Task 1: A link names one subject

**Files:**
- Modify: `src/@types/url/LinkIntent.d.ts`, `src/utils/url/linkIntentFrom.ts`, `src/utils/url/isTakeoverView.ts`, `src/state/url/hashParamSources.ts`, `src/state/url/watchHashReadSaga.ts`, `src/state/navigation/navigateSaga.ts`, `src/state/arrival/arrivalSaga.ts`, `tools/site/utils/appViewProblem.ts`, `tools/site/utils/siteShotActions.ts`
- Create: `src/@types/url/LinkSubject.d.ts` (from `LinkView.d.ts`, moved)
- Delete: `src/utils/url/combineLinkViews.ts`
- Modify: `.github/workflows/ci.yml` (add `cosmomap-staging` to `pull_request.branches`, or no PR of this plan runs CI)
- Test: `tests/utils/url/linkIntentFrom.test.ts`, and the tests that read `intent.view` or `view.kind`: `tests/state/navigation/`, `tests/state/arrival/`, `tests/state/url/`, `tests/packages/website/{homeLinks,lessons,objectCatalogue,places,siteShots}.test.ts`

**review: yes** (sagas)

**Contract:**

```ts
export type LinkSubject =
  | { readonly kind: 'home' }
  | { readonly kind: 'focus'; readonly id: string }
  | { readonly kind: LinkTakeoverKind; readonly id: string };

export type LinkIntent = {
  readonly subject: LinkSubject;
  readonly pose?: FramedCameraPose;
  readonly t?: number;
  readonly orientation?: OrientationFrameId;
  readonly film?: boolean;
  readonly layers?: readonly LayerSwitch[];
};
```

Rules: a takeover (`exhibit`, `tour`, `clip`, first in that order) beats a focus; else the focus; else home. `pose` beside a
takeover is ignored by `navigateSaga`. A `home` subject **with** a pose does what the `pose` view did: commit the pose and
nothing else, on `cut` and on `fly`. `isTakeoverView` becomes `isTakeoverSubject`.

- [ ] `npm run move-files -- src/@types/url/LinkView.d.ts src/@types/url/LinkSubject.d.ts`, then the same for `isTakeoverView.ts` → `isTakeoverSubject.ts` and its test.
- [ ] Update `linkIntentFrom.test.ts` to the new shape and keep every case it has. Its pose/focus cases now assert `{ subject: { kind: 'focus', id }, pose }`; its focus+tour case asserts the tour.
- [ ] Add to the `navigateSaga` tests: `a pose with no object moves the camera and does not run the home view`, for both transitions.
- [ ] Implement; `npm run typecheck:fast` lists the remaining readers.
- [ ] Targeted tests pass: `tests/utils/url tests/state/url tests/state/navigation tests/state/arrival tests/packages/website`.
- [ ] Commit.

### Task 2: Five detail rows and one subject source

**Files:**
- Move: `src/state/url/hashParamSources.ts` → `linkParamSources.ts`; `src/@types/state/url/HashParamSource.d.ts` → `LinkParamSource.d.ts`
- Create: `src/state/url/linkSubjectSource.ts`
- Modify: `src/state/url/shareUrlFor.ts`, `src/state/url/watchHashReadSaga.ts`, `src/state/url/watchHashWriteSaga.ts`, `src/state/url/hashBodyFor.ts`, `src/utils/url/hasDeepLink.ts`, `src/utils/url/linkIntentFrom.ts`, `tools/site/utils/appViewProblem.ts`, `packages/website/src/data/docsUrlParams.ts` (comment only)
- Test: `tests/state/url/hashParamSources.test.ts` (moves along), `tests/state/url/shareUrlFor.test.ts`, `tests/packages/website/docsReference.test.ts`, create `tests/state/url/linkSubjectSource.test.ts`

**review: yes** (Redux, sagas)

**Contract:** `LINK_PARAM_SOURCES` holds `pose`, `t`, `orientation`, `film`, `layers`, in that order. The row type keeps its
fields and gains one, so `shareUrlFor` no longer sets three parameters by hand:

```ts
/** The value a shared link carries, where that differs from the live address. */
readonly share?: (state: RootState, view: SharedView) => string | null;

type SharedView = { readonly framed: FramedCameraPose; readonly simDays: number };
```

`pose`, `t` and `layers` have a `share`; the others fall back to `write`. The subject is one module, not a row:

```ts
export const LINK_SUBJECT_SOURCE: {
  readonly writesOn: readonly ((action: Action) => boolean)[]; // the four old rows' lists, joined
  readonly write: (state: RootState) => LinkSubject;
};
```

`write` order: the running exhibit, tour or clip; else the pending focus id; else the focus; else home. Earth in focus is
home, the rule at `hashParamSources.ts` `focusSource.write` today. A `sky` takeover is not a subject: fall through.
On a hashchange, a **home** subject puts `clearSelection()`, with or without a pose, as an absent `focus` does now; a takeover
leaves the selection to itself.

- [ ] Tests in `linkSubjectSource.test.ts`:
  - `a running tour is the subject, not the object in focus`
  - `a pending focus is the subject before its row resolves`
  - `Earth in focus is home`
- [ ] Keep every case of `shareUrlFor.test.ts` green, unchanged, except key order in the expected string: `pose` first.
- [ ] `docsReference.test.ts` compares the docs table with `LINK_PARAM_SOURCES` **plus** `focus`, `exhibit`, `tour`, `clip`.
- [ ] Implement, targeted tests, commit.

### Task 3: One reader and one writer for the address

**Files:**
- Create: `src/@types/url/AppAddress.d.ts`, `src/utils/url/parseAddress.ts`, `src/utils/url/formatAddress.ts`, `src/utils/url/withFlags.ts`
- Move (each with its test):

```bash
npm run move-files -- src/state/url/hashBodyFor.ts src/state/url/addressFor.ts
npm run move-files -- src/state/url/hashNavigationStarted.ts src/state/url/linkNavigationStarted.ts
npm run move-files -- src/state/url/watchHashSaga.ts src/state/url/watchAddressSaga.ts
npm run move-files -- src/state/url/watchHashReadSaga.ts src/state/url/watchAddressReadSaga.ts
npm run move-files -- src/state/url/watchHashWriteSaga.ts src/state/url/watchAddressWriteSaga.ts
npm run move-files -- src/services/url/createHashChangeChannel.ts src/services/url/createAddressChannel.ts
npm run move-files -- src/services/url/readHashBody.ts src/services/url/readAddress.ts
npm run move-files -- src/services/url/writeHashBody.ts src/services/url/writeAddress.ts
npm run move-files -- src/utils/url/parseHashParams.ts src/utils/url/parseQueryPairs.ts
npm run move-files -- src/utils/url/composeHashParams.ts src/utils/url/formatQueryPairs.ts
```

- Modify: their callers, `src/utils/url/linkIntentFrom.ts`, `src/state/url/shareUrlFor.ts`, `src/utils/url/hasDeepLink.ts`, `src/state/ui/{splashStorage,buildInitialUiState}.ts`, `src/components/containers/ArrivalVeilContainer.tsx`, `src/@types/splash/DeepLinkInput.d.ts`, `packages/website/src/data/{docsGuideFacts,docsReferenceFacts}.ts` (source paths), `tests/helpers/conventions/docAboveDeclarationDebt.ts`
- Test: create `tests/utils/url/address.test.ts`

**review: yes** (sagas)

**Contract:**

```ts
export type AppAddress = {
  readonly subject: LinkSubject;
  readonly params: ReadonlyMap<string, string>; // LINK_PARAM_SOURCES keys only
  readonly rest: string;                        // every other query part, raw, no leading '?'
};
parseAddress(address: string): AppAddress;
formatAddress(address: AppAddress): string;
withFlags(address: string, flags: readonly string[]): string; // adds to `rest`; a flag already there is not added twice
linkIntentFrom(address: AppAddress): LinkIntent;
addressFor(state: RootState): AppAddress;
readAddress(): string;                                  // '' without a window
writeAddress(address: string, mode: 'push' | 'replace'): void;
```

In this part the string is today's spelling: `?dome#focus=body-mars&t=…`, or a bare `focus=body-mars&t=…` as links are
written now. `formatAddress` always writes the `#`. Both functions are pure: no `window`.

- [ ] Tests in `address.test.ts`:
  - `parse and format are inverse`: `it.each` over home, `body-mars`, `pgc-2557`, `pos@1.5,2.5,3`, one exhibit, one tour, one clip, each with and without `t` and `pose`; asserts `parseAddress(formatAddress(a))` equals `a`.
  - `a foreign query is kept byte for byte`: `?dome&utm_source=x%20y#t=1` → `rest === 'dome&utm_source=x%20y'`, and formatting gives it back.
  - `withFlags adds cinema once`.
- [ ] Implement. `hasDeepLink` answers yes for any subject but home, for a `deepLink` row, and for the `?tour` dev flag.
- [ ] Targeted tests: `tests/utils/url tests/state/url tests/services/url tests/state/ui`.
- [ ] Commit.

### Task 4: The website and the tools pass one string

**Files:**
- Modify, website: `packages/website/src/data/appLink.ts`, `src/utils/{appAddress,shotLink,shownLink}.ts`, `shotHash.ts` (move to `shotAddress.ts`), `components/shared/links/{AppLink,AddressStrip,AddressText,ViewLink,OpenApp}`, `components/docs/{View,Example,CiteCaption,DocTable}`, `components/shared/media/{ShotCaption,FeatureFilm}`, `components/pages/{classroom/LinkAnatomy,classroom/ScaleQuestion,domes/DeliveryColumn,domes/Exhibit,features/FeatureGallery,features/LinkSpread,home/Sharing,home/Lessons,home/Screens,home/Stories}`, `src/@types/SiteShot.d.ts` and the `query:` rows of `data/siteShots.ts`, the `query=` uses in `content/docs/{developers/debug,guide/dome-setup,guide/sharing,reference/url-parameters}.mdx`
- Modify, tools: `tools/utils/browser/appUrl.ts`, `tools/utils/shot/{shotOutName,shootLink}.ts`, `tools/utils/record/buildCaptureUrl.ts`, `tools/utils/capture/captureScene.ts`, `tools/site/utils/{siteShotUrl,siteShotActions,appViewProblem,resolveSiteLink,pressCredits,pressFactSheet}.ts`, `tools/site/{checkSiteLinks,shotRequests}.ts`, `tools/shot/parseShotArgs.ts`, `tools/phone/*.ts` callers of `appUrl` and `ShotLink`, `tools/loadtime/measureLoad.ts`, `tools/mock/{mock,parseMockArgs}.ts`, `tools/perf/{bootPerfScenario,perfScenarios}.ts`, `tools/record/virtualTimeSpike.ts`
- Move: `tools/utils/shot/parseShotLink.ts` → `tools/utils/shot/pastedAddress.ts` (with its test)
- Delete: `tools/shot/@types/ShotLink.d.ts`
- Test: the existing tests of the above

**Contract:**

```ts
appLink(address?: string): string;                 // website
appAddress(address?: string): string;              // website, absolute
appUrl(origin: string, address: string): string;   // tools
pastedAddress(raw: string): string;                // a full URL, or what follows /app/ → what follows /app/
```

The `query` prop and the `query` field of `SiteShot` go; the flag is part of the address (`?dome#…`). No file outside
`src/utils/url/` splits an address on `#`, `&` or `=`, or tests it for `tour=` or `pose=`: they use `parseAddress`.
`shownLink` stays the rule for leaving `pose` and `layers` out, and `CiteCaption` uses it. `AddressText` keeps marking
each part, and its `param` callback gets `'subject'` for the place and the key for the others.

`appViewProblem(address: string): string | null` gains the two families its pattern lacks: `satellite-<number>` and `stream-<name>`.

- [ ] Add to `appViewProblem`'s cases (in `tests/packages/website/siteShots.test.ts`, where the others are): `satellite-25544` is accepted, `satelite-25544` is not.
- [ ] Implement; `git grep -nE "split\\('[#&]'\\)|startsWith\\('(tour|pose|layers)=" -- packages/website/src tools` finds nothing about addresses.
- [ ] `npm run site:build` once with a built app in `dist/`, then `npm run site:links` and `npm run site:built`: no broken app link.
- [ ] `npm run shot -- 'focus=body-saturn' --url <dev server>` still shoots Saturn.
- [ ] Commit.

### Task 5: The named-object list

**Files:**
- Create: `src/data/url/namedObjects.ts`, `src/@types/url/NamedObject.d.ts`, `src/utils/string/kebabCase.ts`
- Test: create `tests/data/url/namedObjects.test.ts`; modify `tests/packages/website/objectCatalogue.test.ts`

**Contract:**

```ts
export type NamedObject = { readonly slug: string; readonly id: string; readonly name: string };
export const NAMED_OBJECTS: readonly NamedObject[];
```

Built from the registries `packages/website/src/data/objectCatalogue.ts` walks: planets, moons, Earth, mesh bodies without the
probe spheres, seeded stars, Milky Way, black holes, `FAMOUS_GALAXY_NAMES`, `buildStaticAnchorStructures()`. `slug` is the
registry's own key in kebab-case, before any family prefix (`mars`, `sun`, `virgo-m87`, `milky-way`), so nothing strips
prefixes. `name` is the label; for a galaxy, `commonName`.

- [ ] Tests:
  - `401 rows, no slug twice`: asserts slugs are unique (print the pair that clashes; do not assert the count).
  - `no slug is a full id of another object`.
  - `no slug is exhibit, tour or clip`.
  - `the website's catalogue holds the same objects`: ids of its focus rows equal ids here, as sets.
- [ ] If two slugs clash, stop and report the pair: renaming is the owner's call.
- [ ] Implement, tests, commit.

**Part A ends:** push, draft PR into `cosmomap-staging`, CI green, one whole-branch review, merge on the owner's word.

---

# Part B: the feature (PR 2, `path-links`)

### Task 6: Every server answers `/app/…`

**Files:**
- Modify: `src/worker.ts`, `wrangler.toml` (`run_worker_first = ["/api/contact", "/app", "/app/*"]`, and the comment that says the app has no paths), `vite.config.ts` (`devRootToAppPlugin`), `packages/desktop/src/main/server/resolveAppPath.ts` and its caller, `tools/utils/serve/serveGzipped.ts`
- Test: `tests/worker.test.ts`, `packages/desktop/tests/main/server/resolveAppPath.test.ts`, `packages/desktop/tests/main/server/startAppServer.test.ts`, `tests/tools/utils/serve/serveGzipped.test.ts`

**Rule, the same four times:** for GET and HEAD under `/app/`, the file if it exists (a folder means its `index.html`), else
`/app/index.html` with status 200. Decide by whether the file exists, never by an extension: `pos@1.5,2.5,3` has dots.
Everything outside `/app/` is as today, with its 404.

- Worker: ask `ASSETS` first; only a 404 turns into the app document (`ASSETS` with the path `/app/`). Redirects from `ASSETS` pass through.
- Vite: the plugin covers dev **and** preview. Leave requests for `/app/index.html…` alone: Vite asks for its inline scripts there with a query.
- Desktop: the `/data/` root and the escape checks stay as they are; a path that escapes `dist` is still a 404.

- [ ] Worker tests: `/app/mars/` present → the asset; `/app/pgc-2557/` with `ASSETS` answering 404 → 200 and the app document; `/nope` with 404 → 404; `POST /app/x` with 404 → 404.
- [ ] Desktop and `serveGzipped` tests: `/app/pos@1.5,2.5,3/` → the app document; `/nope` → 404.
- [ ] Implement. By hand: `/app/pgc-2557/` on `npm run dev` and `vite preview` shows the app with no failed request in the console.
- [ ] Commit.

### Task 7: The address becomes a path

**Files:**
- Modify: `src/utils/url/{parseAddress,formatAddress,withFlags,hasDeepLink}.ts`, `src/services/url/{readAddress,writeAddress,createAddressChannel}.ts`, `src/state/url/shareUrlFor.ts`, `src/state/ui/splashStorage.ts`
- Create: `src/data/url/appBasePath.ts` (`/app/`, from `toolPages`)
- Modify, written links: all rows and MDX props that hold a link: `packages/website/src/data/{siteShots,dataSourceNotes,homeLinks,docsUrlParams,docsGuideFacts,objectCatalogue}.ts`, `packages/website/src/content/**`, the page components of Task 4, `tools/perf/perfScenarios.ts`, `tools/capture/capture.ts`, `tools/utils/capture/captureScene.ts`, `tools/mock/mock.ts`, `tools/utils/shot/pastedAddress.ts`, `tools/site/utils/resolveSiteLink.ts`, `tools/phone/loadUrl.ts`
- Test: `tests/utils/url/address.test.ts`, `tests/services/url/writeAddress.test.ts`, `tests/state/url/*`, `tests/tools/site/resolveSiteLink.test.ts`, `tests/tools/utils/shot/*`, website link tests

**review: yes** (sagas)

**Contract** (signatures as in Task 3):

| Address | Subject |
|---|---|
| `` | home |
| `mars/`, `mars`, `Mars/`, `mars//` | focus `body-mars` |
| `body-mars/` | focus `body-mars`, written back as `mars/` |
| `pgc-2557/` | focus `pgc-2557` |
| `earth/` | focus `body-earth`; the app then writes `` |
| `exhibit/solar-system/`, `exhibit/solarSystem/` | exhibit `solarSystem`; `tour/`, `clip/` likewise |
| `nope/` | focus `nope`, which the app fails to find and answers with home, as now |
| `%E0%A4%A/` | home |

`formatAddress` writes `<path>/`, then `?`, then the five keys in table order, then `rest`. Reading decodes percent-escapes in the
path and in the five values; writing leaves `:` `,` `@` as they are. The hash is not read, and the first write drops it.
`createAddressChannel` listens to `popstate`, not `hashchange`. `tools/mock` moves the live page with
`history.pushState` plus a dispatched `popstate`.

The written links: a throwaway script in the scratchpad rewrites every one by calling the **old** `parseAddress` (from
Part A's merge commit) and the new `formatAddress`. Do not commit it. `resolveSiteLink` treats every path under `/app/` as an app link.

- [ ] Extend `address.test.ts`: the round trip runs over **all** `NAMED_OBJECTS`, exhibits, tours and clips, plus one id of each unnamed family (`pgc-`, `sdss-`, `pos@`, `satellite-`, `stream-`, `star-<row>`, `asteroid-`, `<category>-bulk-`).
- [ ] Add one `it.each` over the table above.
- [ ] Add `encoded values open`: `mars/?t=2020-12-21T18%3A00%3A00Z&pose=a%2C0%2C0%2C0%2C2.1%2C0.35%2C60000%2C0` gives the same intent as the plain one.
- [ ] Add `a flag stays a flag`: `tour/grand-tour/?dome` comes back unchanged.
- [ ] Implement, run the script, then `git grep -nE "(focus|exhibit|tour|clip)=" -- packages/website/src tools src README.md` and settle every hit. Comments and READMEs that show an old link change too.
- [ ] `npm run site:build` with a built app, then `site:links` and `site:built`: no broken link.
- [ ] Commit.

### Task 8: Back, Forward and the tab title

**Files:**
- Modify: `src/state/url/{watchAddressReadSaga,watchAddressWriteSaga}.ts`, `src/services/url/writeAddress.ts`
- Create: `src/utils/url/pageTitleFor.ts`, `src/data/url/appTitle.ts`
- Test: `tests/state/url/{watchAddressReadSaga,watchAddressWriteSaga,hashHistoryIntegrity}.test.ts` (rename the last to `addressHistory.test.ts`), create `tests/utils/url/pageTitleFor.test.ts`

**review: yes** (sagas)

**Contract:**

- An entry is **pushed** only when the subject differs from the subject of the current address. Otherwise it is replaced. The arrival, and the first write after Back or Forward, still replace.
- Back or Forward to a home address without a pose flies home: put `goHome()`, whose saga (`watchGoHomeSaga.ts`) already clears and flies. With a pose it keeps the `clearSelection()` of Task 2 and takes that camera.
- A Back or Forward drops an address write that was still waiting in the debounce.
- `pageTitleFor(subject: LinkSubject): string`: a named object, exhibit or tour → `<name> · CosmoMap`; anything else → `APP_TITLE`. The write saga sets `document.title` on every pass, also when the address did not change.
- `APP_TITLE` equals the `<title>` of `app/index.html`.

- [ ] Saga tests:
  - `a clock change during a tour adds no history entry`
  - `focus Mars, then Saturn, adds one entry`
  - `Back to home flies home`: `goHome` is put, once
  - `Back wins over a write that was waiting`
- [ ] `pageTitleFor.test.ts`: `Mars · CosmoMap`; an unnamed galaxy gives `APP_TITLE`; `APP_TITLE` matches `app/index.html`.
- [ ] Implement, targeted tests, commit.

### Task 9: One page for every GPU failure

**Files:**
- Modify: `packages/shared/src/services/gpu/device.ts`, `src/services/engine/engine.ts:375-380`, `src/@types/engine/EngineStatus.d.ts`, `src/main.tsx`, `src/unsupportedPage.ts`, `app/index.html`, `src/hooks/useSplash.ts`, `src/components/Splash/{Splash.tsx,Splash.constants.ts}`, `src/@types/splash/SplashError.d.ts`
- Test: `tests/hooks/useSplash.test.ts`, create `tests/unsupportedPage.test.ts`

**Contract:**

```ts
| { kind: 'error'; message: string; cause?: 'format-version' | 'no-webgpu' }  // EngineStatus
renderUnsupportedPageHtml(aboutHtml: string): string;                          // '' on /app/
```

- Every rejection of `initGpu` carries `cause: 'no-webgpu'` (the `Error` option), a refused device included. The engine passes it on.
- `main.tsx` shows the page in both cases: no `navigator.gpu` (as today) and an engine error with that cause, after unmounting React.
- `app/index.html` gains an empty `<noscript id="about"></noscript>` in `.boot-column`, before the existing `<noscript>`. The page passes that element's `textContent` on: with scripts running, a browser holds a `<noscript>` as text. It is read before the body is replaced.
- `aboutHtml` goes above the card, in the page's own type and colours. The card does not change.
- The splash kind `webgpu-init-failed`, its copy and the `/webgpu/i` message test go.

- [ ] Tests: `the object's name and text come before the WebGPU card`; `without them the page is as it was`. In `useSplash.test.ts` the WebGPU case goes.
- [ ] Implement. By hand in headless Chrome without a GPU (`--disable-gpu`): `/app/mars/` and `/app/` show the page, not the app's panels.
- [ ] Commit.

### Task 10: Object pages, root redirects, sitemap

**Files:**
- Create: `tools/site/writeSearchPages.ts` (the step), `tools/site/utils/{searchPages,searchPageHtml,shortDescription,redirectRules}.ts`, `tools/site/@types/SearchPage.d.ts`
- Modify: `package.json` (`site:search-pages` script; `build` runs it last, after `site:build`), `docs/DEPLOY.md`
- Test: create `tests/tools/site/{searchPages,searchPageHtml,shortDescription}.test.ts`; modify `tests/packages/website/siteBuild.test.ts`

**Contract:**

```ts
export type SearchPage = {
  readonly address: string;             // 'mars/', 'exhibit/solar-system/'
  readonly title: string;               // pageTitleFor(subject)
  readonly name: string;
  readonly text: string;                // never empty
  readonly otherNames: readonly string[];
  readonly wikipedia?: string;          // article title
};
SEARCH_PAGES: readonly SearchPage[];
searchPageHtml(appHtml: string, page: SearchPage): string;
shortDescription(text: string): string; // ≤ 160 characters
redirectRules(): readonly string[];     // '/mars /app/mars/ 301'
```

- **Text, first that exists:** the object's own (`bodyFacts.generated.ts`; the `famous_stars`, `sun`, `famous_galaxies` and `structure_anchors` seeds; `MILKY_WAY_INFO`; an exhibit's `lede`), else its card's `blurb` in `featuredTabs.ts`. None → no page. Earth → no page. Tours marked `dev` → no page.
- **Wikipedia:** `wikiTitle` (body facts), `wikipedia` (structures).
- **`searchPageHtml`** replaces title, description, canonical, `og:title`, `og:description`, `og:url`, `twitter:title`, `twitter:description`; fills `#about` with `<h1>` and `<p>`; adds `about` to the JSON-LD: `{ "@type": "Thing", name, description, alternateName?, sameAs? }`. Everything is escaped for where it lands. A tag it cannot find is an error that names the tag.
- **`shortDescription`:** whole sentences while they fit in 160; if the first does not fit, cut at a word and end with `…`. A full stop inside `approx.`, `St.` or `1.5` does not end a sentence.
- **Redirects:** `/<slug>` and `/<slug>/` for all `NAMED_OBJECTS`, Earth to `/app/`. The step fails above 2,000 rules, or when `dist/<slug>` already exists.
- **Sitemap:** adds the pages to the `dist/sitemap.xml` that Astro wrote.
- The step prints how many pages it wrote and which named objects had no text.

- [ ] Tests:
  - `Mars gets its name, text and Wikipedia article`
  - `an object without text gets no page` (an S-star)
  - `a page keeps no trace of the app's own title, description or address`: on the real `app/index.html`
  - `a quote, an ampersand and </script> in a text cannot break the page`
  - `a missing tag is an error that names it`
  - `shortDescription` on: two short sentences, one long sentence, a first sentence containing `1.5`
- [ ] `siteBuild.test.ts` (built site): `dist/app/mars/index.html` has the canonical `https://cosmomap.org/app/mars/`; `_redirects` holds `/mars`; every sitemap address has a file.
- [ ] Implement; full `npm run build` once. Report the page count (expected about 360 objects plus exhibits and tours) and the size of `dist/app/`.
- [ ] Commit.

### Task 11: The old-link page

**Files:**
- Create: `tools/deploy/oldLinks/index.html` (one static file, inline script, no build)
- Test: create `tests/tools/deploy/oldLinks.test.ts` (runs the page's own script against a fake `location`)
- Modify: `docs/superpowers/plans/2026-12-20-cosmomap-rename.md`, step 4 of the cut (deploy this file as the old host's answer for `/` and `/app/`; other paths stay plain 301s)

**Rule:** split the hash on `&` and the first `=`. Subject: `exhibit`, `tour` or `clip`, else `focus`, else none. Go with
`location.replace` to `https://cosmomap.org/app/` + the subject's raw id (`tour/grandTour/`, `body-mars/`), then
`pose`, `t`, `orientation`, `film`, `layers`, then the old query unchanged. No known key in the hash: the same path on
`cosmomap.org`. The file does not name the old host (the rename plan has a test for that word). A `<noscript>` link to `cosmomap.org` stays.

- [ ] Tests: `#focus=body-mars&t=2020-12-21T18:00:00Z` → `…/app/body-mars/?t=2020-12-21T18:00:00Z`; `#focus=body-mars&tour=grandTour` with `?dome` → `…/app/tour/grandTour/?dome`; `#pose=…` alone → `…/app/?pose=…`; no hash on `/` → `https://cosmomap.org/`. Each result, put through `parseAddress`, gives the subject the old link named.
- [ ] Implement, commit.

### Task 12: Words that describe links

**Files:**
- Modify: `packages/website/src/data/{docsUrlParams,privacyFacts,docsReferenceFacts,docsGuideFacts}.ts`, `packages/website/src/@types/DocsUrlParam.d.ts` (`part: 'path' | 'query'`), `packages/website/src/content/docs/reference/url-parameters.mdx`, `content/docs/guide/sharing.mdx`, `components/pages/home/Sharing/Sharing.tsx`, `components/pages/classroom/LinkAnatomy/`, `public/llms.txt`, `README.md`, `docs/DEPLOY.md`, `docs/DESKTOP.md`, `tools/{shot,phone,mock,loadtime,capture,perf}/README.md`, `.claude/skills/{mockup,phone}/SKILL.md`
- Delete: `docs/backlog/2026-12-21-path-deep-links.md` and its line in `docs/BACKLOG.md`
- Test: `tests/packages/website/docsReference.test.ts`

**Contract:**

- `privacy-counter-records` ends: "The address names what you look at in the app, such as /app/mars/. The date, the camera position and the switched layers come after the ? sign, so the counter does not record them." Its "up to the # sign" clause goes; `checked` gets the day's date.
- `privacy-host-sees` gains: "In the app that address includes the object, the date and the camera position when you open or reload a link that holds them."
- `llms.txt`: the `#focus=` sentence becomes: "Every place has an address: https://cosmomap.org/app/mars/, https://cosmomap.org/app/m31/, https://cosmomap.org/app/exhibit/solar-system/. Add ?t=2033-03-14T21:00:00Z for a moment. All names are listed at https://cosmomap.org/docs/reference/objects/."
- `Sharing` and `LinkAnatomy` mark the same parts as today; the first mark is the place (`mars/`) instead of `focus=…`. Read `docs/superpowers/conventions/ui-ux.md` first.
- URL parameters page: one table for the path forms (object, exhibit, tour, clip), one for the query.

- [ ] Implement; `docsReference.test.ts` compares the query table with `LINK_PARAM_SOURCES` and the path table with the subject kinds.
- [ ] Shoot the home page's sharing section, the classroom link picture and the URL parameters page, desktop and phone, for the owner's check.
- [ ] Commit.

**Part B ends:** push, draft PR into `cosmomap-staging`, CI green, one whole-branch review, merge on the owner's word. Merging deploys staging.

---

## Definition of Done

**Exists**

- [ ] `parseAddress`, `formatAddress`, `NAMED_OBJECTS`, `LINK_PARAM_SOURCES`, `LINK_SUBJECT_SOURCE`, `SEARCH_PAGES`; no `HASH_PARAM_SOURCES`, `combineLinkViews` or `ShotLink`.
- [ ] In `dist/`: about 360 object pages plus exhibits and tours, `_redirects`, and their sitemap rows.
- [ ] `tools/deploy/oldLinks/index.html`, named in the cut's plan.

**Works on `cosmomap.org`** (hidden from search engines until the cut)

- [ ] `/app/mars/`, `/app/mars`, `/app/Mars/`, `/app/pgc-2557/`, `/app/nope/` open the app; `/nope` is a 404.
- [ ] `/mars?t=2033-03-14T21:00:00Z` ends at `/app/mars/?t=…`. If the live edge drops the query, the Worker does these redirects instead.
- [ ] `cosmomap.app/mars` reaches Mars.
- [ ] Mars → Saturn → Back → Forward: address, tab title and view agree each time. Back to `/app/` flies home. One Back leaves the grand tour.
- [ ] Share from a moved camera, open the link in a private window: same view, same time, no welcome screen.
- [ ] `/app/tour/grand-tour/?dome` starts the tour in dome mode.
- [ ] `/app/mars/` without scripts, and in headless Chrome without a GPU, shows Mars and its text.
- [ ] The loading screen on `/app/mars/` looks as it did.
- [ ] The desktop app opens `/app/mars/` and `/app/pgc-2557/` from its own server.

**Measured**

- [ ] Time to first frame of `/app/`, staging before and after Part B: the Worker now runs for every app page.

**Not in this plan**

- The loading screen, article pages per object, preview pictures per object.
- Deploying the old-link page: that is the cut.
- Search Console: after the cut, when the noindex rule goes.
