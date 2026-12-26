# Path deep links

Every place in the app gets a readable address: `cosmomap.org/app/mars/` instead of
`/app/#focus=body-mars`. Search engines can index each object, and people can read, type and
share the link.

**Status:** approved by the owner, 2026-12-26; search content (§6) added the same day. Branch base: `cosmomap-staging`.

## 1. Goals

- The path says **what** is shown; the query says **how** (time, camera, orientation, film, layers).
- `cosmomap.org/mars` redirects to `/app/mars/`.
- Each named object with a text of its own has a page a search engine or AI assistant can read: title, description,
  canonical address, the text itself, sitemap entry.
- Back, Forward and Share keep working.
- Links people already shared on `skymap.rulkens.com` land on the right place after the cut.

**Not in scope:** the loading screen, which stays as it is (owner, 2026-12-26); new object names or copy; renaming ids
inside the app; per-object preview images; article pages per object (decide from Search Console after the cut); the
`skymap` Worker's last deploy itself (the cut's plan does that; this design supplies its page).

**Would make it a failure:** a `/app/…` link that answers 404; an address that names an object
the screen doesn't show; two spellings of the link format to keep in step.

## 2. The address

```
/app/                              home (Earth)
/app/mars/                         a named object
/app/pgc-2557/                     any other object: its full id
/app/exhibit/solar-system/         an exhibit   (tour/, clip/ likewise)
/app/mars/?t=2020-12-21T18:00:00Z  … at a moment
/app/?pose=a,0,0,0,2.1,0.35,60000,0   a camera with no object
/app/tour/grand-tour/?dome         a flag, kept as written
```

| Part | Rule |
|---|---|
| Named object | its id without the family prefix, kebab-case: `body-mars` → `mars`, `m31` → `m31`, `milkyWay` → `milky-way` |
| Unnamed object | the segment **is** the id: `pgc-2557`, `sdss-…`, `pos@…`, `satellite-25544`, `stream-…`, `<category>-bulk-…`, `star-<row>` |
| Full id of a named object | opens it; the address then becomes the short one |
| Exhibit, tour, clip | registry id in kebab-case; the raw id (`solarSystem`) opens it too |
| Unknown name | opens home and the address becomes `/app/`, as an unknown `#focus` does today |
| Query parameters | `pose`, `t`, `orientation`, `film`, `layers`, values spelled as today |
| Everything else in the query | kept byte for byte (`?dome` stays `?dome`, not `?dome=`), after the parameters |
| Missing trailing slash | opens; the app writes the slash back |
| Upper case | a short name opens in any case: `/app/Mars/` → `/app/mars/` |
| Percent-encoding | decoded on reading, in the path and in the five values, since mail and chat apps encode them; Cloudflare redirects `/app/pos@1.5,2.5,3` to `/app/pos%401.5%2C2.5%2C3` |
| The hash | not read. The app drops it on its first address write |

Earth **is** home: `/app/earth/` opens Earth and the address becomes `/app/`, the rule the hash has now. So Earth
has no search page of its own (`/app/` is it), and `cosmomap.org/earth` redirects to `/app/`.

During a tour, exhibit or clip the address names **that**, not the object in focus.

## 3. Contracts

### LinkIntent: one subject, details beside it

```diff
 export type LinkIntent = {
-  readonly view: LinkView;
+  readonly subject: LinkSubject;
+  readonly pose?: FramedCameraPose;
   readonly t?: number;
   readonly orientation?: OrientationFrameId;
   readonly film?: boolean;
   readonly layers?: readonly LayerSwitch[];
 };
```

```ts
export type LinkSubject =
  | { readonly kind: 'home' }
  | { readonly kind: 'focus'; readonly id: string }
  | { readonly kind: LinkTakeoverKind; readonly id: string };
```

`combineLinkViews` is deleted. A pose with an exhibit, tour or clip is ignored, as now.

### The parameter table: nine rows become five

`HASH_PARAM_SOURCES` → `LINK_PARAM_SOURCES`, rows `pose`, `t`, `orientation`, `film`, `layers`, same row
shape. The four subject rows become one source beside the table:

- **write:** the running exhibit, tour or clip; else the pending focus id; else the focus; else home.
- **triggers:** the three rows' `writesOn` lists, joined.
- **absent:** a home subject clears the selection, as an absent `focus` does now.

### One reader, one writer

```ts
type AppAddress = {
  readonly subject: LinkSubject;
  readonly params: ReadonlyMap<string, string>; // the table's keys only
  readonly rest: string;                        // foreign query, raw
};
parseAddress(address: string): AppAddress;   // 'mars/?t=…', whatever follows /app/
formatAddress(address: AppAddress): string;  // the same string back
```

Pure, no `window`. App, website and tools all use these two; nobody else spells the format.
**Law, tested:** for every named object, exhibit, tour and clip, and one id of each unnamed family,
`parse(format(a))` equals `a`.

### Named objects

`src/data/url/namedObjects.ts`: rows of `{ slug, id, name }`, derived from the registries the app already
bundles. Galaxy names come from `famousGalaxyNames.generated.ts` (`commonName`), which is in the app today. Nothing
generated, nothing checked in. The website's `objectCatalogue.ts` keeps its own rows, which add kinds, other names and
places. A test fails when:

- the catalogue and this list do not hold the same object ids;
- two slugs are equal, or a slug equals a full id of another object;
- a slug is `exhibit`, `tour` or `clip`;
- a slug equals a website page or a folder at the root of the built site.

### Links in the website and tools

One string, whatever follows `/app/`:

```diff
-appLink(hash?: string, query?: string)
+appLink(address?: string)
-link: 'focus=star-sun'
+link: 'sun/'
```

`ShotLink { search, hash }` is replaced by that string. `npm run shot -- 'mars/?t=…'` works, and so does a
pasted full address. The ~340 written links are rewritten by a script that is not committed.
`tools/site/utils/appViewProblem.ts` keeps checking every one.

## 4. In the app

- **Read:** at start, and on `popstate` (replaces `hashchange`).
- **Write:** the full address, on the same triggers as now.
- **History entry:** pushed only when the **subject** changes; otherwise the current entry is replaced.
  - Back therefore steps through places. Today a changed clock or orientation is a step too.
  - A tour sets the clock and rolls the camera as it plays; those replace, so one Back leaves the tour.
  - The arrival still replaces, and so does the first write after Back or Forward.
- **Back to `/app/`** flies home, like the Home button. Today the card closes and the camera stays put.
- **Back to an address without `pose` or `layers`** leaves them as they are, as now.
- **Tab title:** follows the subject, or the tab would say "Mars" after flying to Saturn. Named object,
  exhibit or tour: `<name> · CosmoMap`. Anything else: the app's own title.
- **Welcome screen:** skipped for any subject but home, or when `pose` or `t` is present. The dev flag
  `?tour` keeps skipping it.

## 5. Serving

Rule for every server: under `/app/`, the file if it exists, else `/app/index.html` with status 200.
Only GET and HEAD. Nothing but page documents lives under `/app/`, so no missing script can come back as HTML.

| Server | Change |
|---|---|
| Worker | `run_worker_first` gains `/app/*`; a 404 from the assets becomes the app document |
| Vite dev and preview | the existing `/app` plugin gains the fallback, for both servers |
| Desktop | `resolveAppPath` |
| `serveGzipped` (load-time tool) | same rule |

The rest of the site keeps its 404 page.

## 6. Search pages and root redirects

One build step after the website build writes from `namedObjects`, Earth excepted.

**Who gets a page:** each named object, exhibit and tour that has a text of its own: 360 of the 401 objects. The 40
S-stars and the Søndermarken model have none, so their links open the plain app page (canonical `/app/`).
The text is what the app already has: body facts, the structure, star, Sun and galaxy seeds, Milky Way info, an exhibit's
lede, else the search palette's blurb. No new copy.

**`dist/app/<slug>/index.html`** is the built app page with:

- **Head:** its own title, description, canonical, `og:title`, `og:description`, `og:url` and matching `twitter:` tags.
  The description is the text, cut at a sentence end within 160 characters (at a word, with `…`, when the first sentence is longer).
- **Text:** the name as `<h1>` and the full text, in a `<noscript id="about">` inside the boot screen. Crawlers that
  read only the raw HTML get it; a visitor whose scripts run never sees it. On `/app/` the element is there and empty.
- **JSON-LD:** the app's block gains `about`: a `Thing` with `name`, `description`, `alternateName` and `sameAs` (the
  Wikipedia article), the last two only where the app has them.

The step fails if a tag or the `#about` element is missing from the app page.

**`dist/_redirects`:** `/mars` and `/mars/` → `/app/mars/`, 301, for all 401 named objects (Earth to `/app/`). About 802 of
the 2,000 rules Cloudflare allows; the step fails above the limit.

**Sitemap:** one row per page above.

Unnamed objects get the plain app page, whose canonical is `/app/`. No root redirect either.

The pages add about 40 MB to the upload (≈ 370 × 106 KB). The desktop build has none, since it
builds only the app; its server's fallback opens the same addresses.

### Without a usable GPU

A crawler that runs scripts usually has no GPU. Today such a browser gets one of two screens:

| Browser | Today | New |
|---|---|---|
| no `navigator.gpu` | the "CosmoMap needs WebGPU" page | the same page, with the name and text of `#about` above its card |
| `navigator.gpu`, but no adapter (headless Chrome, a blocked GPU) | on a deep link: the app's panels over "ERROR: No WebGPU adapter available" (seen on staging, 2026-12-26) | the same page |

So every failure to get a GPU ends on one page. The engine marks that error with a cause, and the welcome screen's own
WebGPU message goes.

## 7. Old links

- The new app does not read `#focus=…`.
- `skymap.rulkens.com` gets one last page at the cut. It turns the hash into a path and calls
  `location.replace`: `#focus=body-mars&t=…` → `https://cosmomap.org/app/body-mars/?t=…`.
- It needs no name list, because full ids open too. The app then shortens the address.
- Exhibit, tour or clip wins over focus, as in the app today.
- This design builds and tests the page's translation; the cut deploys it.

## 8. Privacy

- The object's name now reaches Cloudflare with each page load. Time, camera and layers do too, after the `?`.
- The visit counter records the path (owner's ruling, 2026-12-26). Counterscale still drops the query except
  `utm_` labels.
- `privacyFacts.ts` now says the opposite ("What you look at in the app … is not sent"). The new text ships in the
  same PR, with the URL parameters page.
- `llms.txt` replaces its `#focus=` line with the path forms and a few examples, so an assistant can write a link itself.

## 9. Ground preparation

Its own PR into `cosmomap-staging`, before the feature. Addresses still use `#`; nothing a visitor sees changes.

| # | Commit | Goes |
|---|---|---|
| 1 | `LinkIntent` has one subject, pose beside it | the pose/focus merge (`combineLinkViews.ts`) |
| 2 | Five-row parameter table, one subject source | `shareUrlFor.ts:29-32` setting three parameters by hand |
| 3 | One reader and one writer; website and tools pass one string | parameter names spelled in `shotOutName.ts`, `appViewProblem.ts`, `shownLink.ts`, `CiteCaption.tsx`, `ShotCaption.tsx` |
| 4 | The named-object list in `src/data/url/` | short names spelled per caller |

An old link can still hold a focus and a tour. The reader picks the tour, as `combineLinkViews` did. The writer
already writes the tour alone, so during a tour the focus no longer shows in the address.

CI runs only for PRs into `main`. The prep PR adds `cosmomap-staging` to the `pull_request` branches in `ci.yml`.

**Feature PR,** also into `cosmomap-staging`: the switch in the two functions, `popstate`, the servers, the written
links, search pages and redirects, the no-GPU page, tab title, old-link page, privacy and docs. It deletes the backlog item.

## 10. Approaches weighed

| Choice | Picked | Not picked, and why |
|---|---|---|
| Link value | one subject + details | a path/query column on the nine rows: four rows would spell one choice |
| Object ids | strings, as now (owner) | typed ids, `/app/galaxy/pgc-2557/`: rewrites 12 selection rows |
| Short names | derived in code | a generated table: goes stale |
| Search pages | files made at build | the Worker editing the page per request: also needs a table, and only works on Cloudflare |
| Text for crawlers | in `<noscript>` | on the loading screen (owner: not now); hidden with CSS: reads as cloaking |
| History | push on a new subject | push on every change, as now: a tour's own clock changes would each take a Back |
| Fallback | only under `/app/` | single-page mode for the whole site: loses the website's 404 |

## 11. Tests and checks

**Tests:** the round-trip law; slug collisions; foreign query kept raw; a tour outranks the focus; unknown name → home;
a clock change during a tour adds no history entry; Back to `/app/` flies home;
Worker fallback under `/app/` and 404 elsewhere; desktop resolver, with an id that contains dots; page step fails on a
missing tag, escapes the text and skips an object without one; no adapter ends on the no-GPU page; old-hash translation; every written website link (existing check).

**On staging, with curl and a browser:**

- `/app/mars/`, `/app/mars`, `/app/pgc-2557/`, `/app/nope/` → the app. `/nope` → 404.
- `/mars?t=…` → `/app/mars/?t=…`. Cloudflare doesn't document that the query survives; it does in wrangler's local
  server (2026-12-26). If the live edge drops it, the Worker does the redirects instead.
- `cosmomap.app/mars` reaches Mars.
- Fly Mars → Saturn → Back → Forward: address, title and view agree each time.

- With scripts off, and in headless Chrome without a GPU: `/app/mars/` shows Mars and its text.

**Measured:** time to first frame of `/app/` before and after, because the Worker now runs for every app page.
