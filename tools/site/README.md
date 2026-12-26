# tools/site

One-shot generators for the website's committed assets and its hero media. Each is run by hand when its input changes.

| Script                 | Run                                                        | Writes                                                                                                      |
| ---------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `makeFavicon.ts`       | `npx tsx tools/site/makeFavicon.ts`                        | `public/favicon.svg`, `apple-touch-icon.png` and the remote's `icon-192.png`, `icon-512.png`, from the mark |
| `buildHeroMedia.ts`    | `npm run site:media -- [recording]`                        | the flight's stills (one pair per stop) and its scrub video, from the recording                             |
| `shootSiteShots.ts`    | `npm run site:shots -- --url <app server>`                 | every picture in the shot manifest, AVIF and WebP, and the link-preview cards                               |
| `shootSiteLoops.ts`    | `npm run site:loops -- --url <app server>`                 | every film in the loop manifest, H.264 in MP4                                                               |
| `buildPressKit.ts`     | `npm run site:press-kit -- [--recording <file>]`           | the About page's press kit zip, and its size for the page                                                   |
| `compareSite.ts`       | `npm run site:compare -- --baseline <dir> --current <dir>` | `report.txt` and base/cur/diff PNGs of every page that differs, in the temp folder                          |
| `subsetDisplayFont.ts` | `npx tsx tools/site/subsetDisplayFont.ts`                  | the site's subset of Cormorant Garamond (needs `pyftsubset`)                                                |

## Hero media

`npm run site:media` cuts the Home flight from `recordings/earthUniverseLoop-3840x2160-60fps-20260817-152155-60M.mp4` (needs `ffmpeg` on `PATH`). `recordings/` is gitignored and exists only in the main checkout, so a worktree run passes that file's absolute path as the argument.

- **Stills** are the flight at every width, so they are committed: `packages/website/src/assets/flight/<stop id>-landscape.avif` (1600 px wide) and `<stop id>-portrait.avif` (a 720x1280 crop for upright screens), one pair per row of `packages/website/src/data/flightStops.ts`, cut at that row's `atSec`. A row's `portraitX` moves the crop sideways; `portraitZoom` below 1 widens it and pads with black (only for a frame with black edges). The site derives the smaller widths and the WebP fallbacks at build. About 2 MB for nine stops.
- **Video** goes to `public/data/site/<videoFile>`, gitignored: never commit it. It is 1280x720, 24 fps, H.264, no audio, `+faststart`, a keyframe every second so scroll seeks stay cheap. Cut points, size, CRF and the measured trade-offs are in `heroMediaPlan.ts`. An existing file is kept, not re-cut: delete it or bump the name.
- **Stop times are whole film frames** (multiples of 1/24 s): at a stop the film rests on the frame its still was cut from, and the page swaps in the sharper still. Change a time and re-run the tool, then look at the page.
- **Versioning**: the production copy is served `immutable`. New bytes need a new `videoFile` name (bump `v1`); the site reads the name from the plan.
- **Upload** is the owner's step: see "Site media" in `docs/DEPLOY.md`.
- After changing a cut point, re-check every stop's name against its still: each name must be something drawn or labelled in that frame.

## Press kit

`npm run site:press-kit` writes `public/data/site/cosmomap-press-kit.zip` (gitignored; upload it with `tools/deploy/uploadSiteMedia.sh`, see "Site media" in `docs/DEPLOY.md`) and `packages/website/src/data/pressKit.json`, the zip's name and size the About page prints, which is committed. What goes in is in `pressKitPlan.ts`:

- `logo/`: the site's Wordmark as SVG, with the word turned to outlines (opentype.js, from `fonts/CormorantGaramond-SemiBold.ttf`) so it draws with no font installed, and as 2000 px PNGs, transparent and on a ground, in light ink for dark grounds and dark ink for light ones. `icon/`: the app icon as macOS draws it (`packages/website/src/utils/cosmoMapIcon.ts`), as SVG and as PNGs at 512 and 1024.
- `pictures/`: the rows of `packages/website/src/data/pressPictures.ts`, each from its shot master in `data/shots/site/` (the widest committed file if the master is missing), as JPEG on black. `credits.txt` gives each one's words from the shot manifest, the credit to print and its sources' terms from that file. A new picture is a row there.
- `portrait/`: the maker's portrait. `film/`: a cut of the hero recording, through the same encoder as the hero video (`utils/scrubVideoArgs.ts`); the recording is in the main checkout only, so a worktree passes `--recording <absolute path>`.
- `fact-sheet.md`: a 50-word and a 150-word description made of the fact registry's own sentences (`short` and `long` in the plan), the licence, the data sources, the addresses and the contact. `tests/tools/site/pressFactSheet.test.ts` fails when a fact row grows the descriptions past their lengths.
- The fact registry imports `CITATION.cff` as Vite's `?raw`; the script runs with `rawTextImports.mjs`, a loader that gives Node the same.

## Shots

`npm run site:shots -- --url http://localhost:<port>` takes every row of `packages/website/src/data/siteShots.ts` from a running app (this checkout's `npm run dev`, with catalogue data: see the `link-data` skill) and writes it to `packages/website/public/shots/<id>-<width>.<hash>.avif` and `.webp` (`SITE_SHOTS_DIR.ts`), which are committed; a retake deletes the row's old files. The hash is the first 8 hex digits of the file's SHA-256 (`utils/shotFileName.ts`), so a retake is a new URL and `public/_headers` caches the folder for a year. Nothing is resized at build, and the bundler never opens the files: Astro copies the site's `public/` as it is, and the pages read one listing of the folder by id (`shotFiles.ts`, `virtual:shot-files`). Imported, all 918 were open at once and Cloudflare's build failed with "Too many open files".

- A deep link carries the layer and caption switches (`layers=`, written from a row's `settings` by `packages/website/src/utils/shotLayerSwitches.ts`); the rest of a row's `settings` is what the runner changes after the link has loaded (exposure, a lens, passes). `tools/site/utils/siteShotActions.ts` turns them into store actions; `npm run shot` itself is untouched.
- Two settings change what is photographed instead of the scene. `ui: true` loads the link without `?cinema` and takes the whole page, the app's interface included, where every other row is the canvas alone. `searchFor: 'Jupiter'` (with `ui`) opens the search with the `/` key and types that text before the shot. `keys` (with `ui`) presses keys in order before the shot, in Playwright's names (`]`, `Shift+N`), to bring the app to the state a page describes: `first-flight-clock` presses `]` five times for a clock at 6 hr/s. `crop` keeps one part of the frame, for a phone's cut of a wide interface shot; the master stays whole. `element: '<selector>'` (with `ui`, not with `crop`) takes one element of the interface alone on a transparent ground, grown by 24 px for its shadow, so the site can lay it over a picture; the AVIF and WebP keep the alpha.
- `exposure: 4.5` sets the tone map's exposure for that shot (the app's default is 3), to lift a dark side or calm a burnt highlight. It's the first thing to try when a judged picture reads too dark or too bright.
- `matte` takes the subject alone, with real transparency, for a page to lay over its own picture. The runner leaves out every sky pass (`tools/site/matteHiddenPasses.ts`) except the row's `keepPasses`, and also the row's `hidePasses` (the planet behind a craft, the ground under a rover). `matte: 'occluding'` is for bodies and craft, which hide what is behind them: the frame is drawn on black, then on white (the app's `debug.matteWhite` turns the `hdr` clear white), and alpha = 1 − (white − black) / (the two grounds' gap) per pixel, the colour un-mixed from the black frame (`utils/differenceMatte.ts`). The gap is read off the frame, so neither tone curve nor exposure needs knowing; over magenta its edges land within 1–2 levels of the app's own render on that colour. `matte: 'emissive'` is for light that adds to what is behind it (points, flow ribbons, filaments, the density volume): a black/white pair reads such light as empty, so alpha is the black frame's brightest channel (`utils/emissiveMatte.ts`); OVER a dark ground that matches the app, and `mix-blend-mode: plus-lighter` is the exact sum. Fine emissive detail compresses badly: the flow cut-out is over a MB at 1920. `shadow: true` (occluding) adds a `<id>-shadow` multiply layer (white = no shadow): the scene with the craft left out, divided by the same without its contact shadow (`utils/shadowLayer.ts`), for the page to put under the cut-out with `mix-blend-mode: multiply`. A craft in space casts no shadow to catch; give its cut-out a CSS `drop-shadow` instead. `ambient: 0.15` lights mesh bodies with a uniform fill of that fraction of sunlight (`debug.meshAmbient`; the app has none), to open up a craft's shadow side.
- Each row is shot at twice its `size` and kept as a PNG in `data/shots/site/` (gitignored). `--from-masters` re-encodes from those, for a change of widths or quality; `--only id,id` limits a run.
- The last step sets the link-preview cards in the browser, so the logo and line are the repo's Cormorant (`utils/makeShareCards.ts`): the `og-card` row becomes the app's `public/og-image.jpg` and the site's default card, and each landing page in `packages/website/src/data/shareCards.ts` gets its own from its row, with its footer name as the line.
- Look at every picture after a run. Surface imagery streams in late (`settleMs`), and `tour-cosmic-web` is taken from a tour that keeps turning, so its framing differs a little each time.
- Budget: at most about 400 KB for a row's largest file. The runner prints each file's size.
- A row's `denseQuality` lowers the AVIF quality of every width above its narrowest, and those widths' WebP takes `denseWebp` from `shotEncoding.ts` (quality 30, alpha 70: a lossless alpha was most of a point cut-out's bytes). Use it only where the wider files are drawn at 2x or more (the upright cuts a phone gets), and look at the result at that density.
- **Trying a framing.** `npm run site:shots -- --url <app> --try '<hash body>' [--settings '<json>'] [--size 1600x1000] [--query dome] [--name n] [--out dir]` takes one picture that is in no row, with the same settings a row takes (`exposure` and `matte` among them), and writes `<out>/<name>.png` (the temp folder's `site-shot-try/` by default), cropped as the row would be, with `<name>-shadow.png` beside it for a `shadow` setting. It touches neither the manifest nor the assets: try several framings, then write the one you keep as a row.

## Loops

`npm run site:loops -- --url http://localhost:<port>` records every row of `packages/website/src/data/siteLoops.ts` from a running app and writes it to `packages/website/src/assets/loops/<id>.mp4` (H.264), which is committed: the files are small, ship with the site and need no upload. A loop is the short silent film inside a place's disc on Home; the page fetches one only when a visitor points at that place.

- A row names the shot it starts from (`shot`), so the film opens on the picture it lies over, and a `motion`. `orbit` takes the camera once round its target with the clock stopped; `swayDeg` swings it that far to each side and back; `clockDays` runs the clock, which must bring the scene back to its start (Earth: one turn against the stars, 0.99727 days), and leaves the camera alone unless the row adds `orbitTurns` or `swayDeg`. Those end where they began, so the film repeats without a seam. `live` moves nothing and takes frames of a scene that moves by itself (the flow ribbons, which run on the wall clock): it records a second longer and fades that extra second into the film's start, since nothing brings such a scene back.
- The runner moves the camera or the clock one step, draws a frame and reads the canvas, so a slow frame costs time and never smoothness. Frames are kept as PNGs in `data/shots/site/loops/<id>/` (gitignored); `--from-masters` re-encodes from those, `--only id,id` limits a run. Needs `ffmpeg` with `libx264`.
- Size, frame rate, CRF and the cap are in `siteLoopPlan.ts`, with the measurement that chose H.264 over AV1 (at these sizes AV1 turns the coloured stars grey). A file over the cap is encoded again at a higher CRF until it fits; the runner prints each file's size and the CRF it ended on, and fails if a file cannot be brought under.
- What costs bytes is every pixel changing: a full orbit of a dense field of points (Laniakea) is 1.8 MB at the starting CRF, a sway of 5 degrees fits the cap. Choose the motion before raising the cap.
- Look at each film after a run: a camera orbit passes the night side of a planet, which is true and dark.

## Workbench pictures

`npx tsx tools/site/shootWorkbench.ts <id> <address>` takes the picture of one row of `packages/website/src/data/workbenches.ts` from wherever that workbench is served and writes it to `packages/website/src/assets/workbenches/<id>-<width>.avif` and `.webp`, which are committed. A workbench has no deep link and no settings, so it is not in the shot manifest: what the runner does on the page is given as flags (the file's header lists them), and the commands each picture was taken with are these.

| Picture   | Command, after `npx tsx tools/site/shootWorkbench.ts`                                       |
| --------- | ------------------------------------------------------------------------------------------- |
| `galaxy`  | `galaxy https://cosmomap.org/galaxy/`                                                       |
| `mcpm`    | `mcpm https://cosmomap.org/mcpm/ --quality 40`                                              |
| `flow`    | `flow http://localhost:<port>/ --fill intensity=0.8 --wheel=-4000 --settle 25000`           |
| `scene`   | `scene http://localhost:<port>/ --settle 25000`                                             |
| `curator` | `curator --from-master`, after the steps under the table                                    |
| `albedo`  | `albedo http://localhost:5700/ --settle 15000`                                              |
| `audit`   | `audit file://<repo>/tools/structure-audit/out/structureAudit.html --dark --click Layering` |

- The flow workbench as it opens is a faint ball in a black window: the picture raises the intensity and zooms in. The audit page is light by default and would be the one bright rectangle on a dark page, so it is asked for its dark colours.
- The curator's picture shows a galaxy half-way through, which takes a file dropped on the tool: serve it with `STARNET_WEIGHTS` set (its README), choose C12, drop `public/images/famous-curated/c12/source.webp` on the middle, fill the three attribution fields from that folder's `recipe.json` and press Commit with the requests to `/api/export` and `/api/build-famous` refused, so that it removes the stars and writes nothing. Save the window at 2880x1800 as `data/shots/site/workbenches/curator.png` and run the command.
- A tool's dev server shares the app's dependency cache (`node_modules/.vite`) and re-optimises it. Beside a running app server, give the tool a `cacheDir` of its own.
- `--settle <ms>` is the wait before the shot (12 s if left out): the scene workbench needs about 25 s to stream its splats. `--from-master` writes the files again from the PNG of the last run (`data/shots/site/workbenches/`, gitignored), for a change of quality.
- Budget, as for the shots: at most about 400 KB for the largest file. `--quality` lowers the AVIF quality of the two wider files; the MCPM picture, a cloud of points, needs 40.
- The runner fails on an address that does not answer and on a picture that is one flat colour. Look at each picture all the same: it must show what its caption says.

## Link check

`npm run site:links` (after `npm run site:build`, and in CI) walks the site's `dist/**/*.html` (not the app's or the tool pages' folders) and resolves every internal `href`, `src` and `srcset` candidate: pages and files against the build, then shared root files (`/fonts`, `/images/featured`, `/favicon.svg`) against the repo's `public/`, `/app/` as the app, and `#anchors` against the target page's ids. The only pages a link may point at before they exist are the `planned` rows of the docs tree (`packages/website/src/data/docsTree.ts`); such links are reported as pending. The check fails if a planned page now exists, so the PR that writes a page sets its row to `live`.

## Structure check

`npm run site:structure` (after `npm run site:build`) compares each landing page's `<page>.structure.yaml` (`packages/website/src/content/pages/<page>/`) with its built HTML: the YAML's sections are the page's h2s and their `parts` its h3s, inside `<main>`. A heading only one side has fails the check.

## Section shots

`npm run site:sections -- /features/ [--url http://localhost:5800] [--widths 1440,400] [--label before] [--out <dir>]` shoots one page of the RUNNING dev site at each width. It writes the full page, then one picture per h2 section (`<label>-<width>-<n>-<slug>.png`), after one scroll through the page so lazy pictures load, with the dev overlays and the fixed bar hidden. It is the screenshot half of the `site-restyle` skill's design round trip. The page's HMR socket is held open and silent, so another edit to the site does not reload the page under a run.

## Picture report

`npm run site:judge -- /features/ [--url http://localhost:5800] [--widths 1440,1024,400] [--dpr 2] [--label judge] [--out <dir>]` writes the section shots above, then judges every site shot (`<img>` from `shots/`) and every `<video>` in `<main>` at each width, on a screen of `--dpr` (2 by default, the density the browser chooses files for). The output folder (the temp folder's `site-judge/<page>/` by default) holds `report.md`, `report.json` and `contact-<width>.png`.

- Per picture: its shot id and row link, its section, its laid-out box, the file width the browser chose against the device pixels the box needs, the share `object-fit: cover` cuts away, its brightness as displayed (mean, 5th and 95th percentile luma) and its alt text.
- Flags: `UPSCALED` (the source is more than 5% narrower than needed; it says whether a wider file exists, a `sizes` fault, or the row needs a reshoot), `CROPPED` (cover cuts away over 30%), `STRETCHED`, `TOO DARK` (the brightest 5% stays under a fifth of white: ask for `exposure`), `BURNT` (5% at white), `NO ALT`, `NOT LOADED`. The thresholds are in `utils/judgePicture.ts` and `utils/brightnessFlags.ts`.
- The contact sheet shows each picture cropped from the page as displayed, after it has been scrolled to the middle of the window and given time to arrive, labelled with its id and flags, in page order, so framing, angle and light compare across neighbours. A slide hidden under another at that moment is drawn from its own file instead and marked `hidden slide`.

## Shot requests

A page designer who wants a different picture and does not reshoot it alone files a request for whoever runs the shoot. Each is one JSON file (`@types/ShotRequest.d.ts`) in `.superpowers/site/shot-requests/` (gitignored; the root is `SITE_NOTES_ROOT.ts`), named `<UTC time>-<requester>-<subject>.json`, and checked on every write and listing.

```
npm run site:requests -- list [--open]
npm run site:requests -- add --requester <who> --page /features/ --section '<h2>' --subject '<what>' --why '<why>' [--shot <id>|new] [--link '<hash body>'] [--settings '<json>'] [--size 1600x1000]
npm run site:requests -- answer <file> --status done|declined [--ids a,b] --answer '<what was done>'
```

A link and settings tried with `site:shots --try` go in the request. A done request names the shot ids to use (they must be in the manifest) or says what was done; a declined one says why.

## External link check

`npm run site:external` (after `npm run site:build`; needs the network, so not in CI) asks once for every `http(s)` address the built pages link to, without its fragment, two at a time to a host. An address that fails a plain request is opened in Chromium, since many publishers serve a browser and refuse a script; a DOI is good when doi.org redirects it. What is left is printed in two lists, each address with its status, its pages and the data row or line of `ATTRIBUTIONS.md` that holds it: addresses that are gone (404, 410, a server error, no such host), which fail the run, and addresses that refuse a robot (403, 405, 429), for a person to open. `--only <host>` limits a run. Run it twice before believing a failure.

- Links to the repository's files on `main` fail until the branch that adds those files is merged.
- Some `Upstream` lines of the licence record are the folder or endpoint the build downloads from, not a page (`planetarymaps.usgs.gov/mosaic/`, an S3 prefix, a cutout service that wants parameters): they answer 404 or 400 to a reader as well.

## Repeat check

`npm run site:repeats` (after `npm run site:build`, and in CI) reads every built page and counts, for each row of `packages/website/src/data/facts.ts`, the pages that print its sentence in full outside their list of sources. It fails when a row stands on more pages than `MOST_PAGES` in `tests/packages/website/factRepeats.test.ts`, which was the worst row on the day the check was written and is only ever lowered. A row is stated on one page; another page says it in a clause of its own and links there: `<Fact id="…" brief to="/science/#distances">the clause</Fact>`, which keeps the row in that page's sources. The check is a Vitest file because the fact tables load through Vite; in the ordinary test run, before a build exists, it is skipped.

## First-screen check

`npm run site:fold -- --url http://localhost:<port>/` opens every page of a running website (`npm run dev --workspace @cosmomap/website`) in the windows of `foldSizes.ts` and fails when a page's opening section does not fit the first screen. A served build works as well, and is steadier than a dev server that reloads under the run; its server must answer an unknown address with the build's `404.html`, as a host does, or the 404 page is reported as having no opening. Run it after changing a header, its copy or its picture; it needs a browser and a server, so CI does not run it.

- The opening section is the one element marked `data-opening`. `PictureBand` (with `gap="none"`), `DiscBand` and the Home flight set it; a docs page has no picture, and its title block is its opening section (the Docs layout and `DocsMap` set it). A page without one fails.
- Docs pages are made by one pattern file, so the check takes them from the docs tree's `live` rows.
- Wide windows: the whole section ends inside the window, the picture's label included. Phones (the rows marked `phone`): the title and the lead are inside and the picture has begun; its label may be below.
- A docs page's opening section is only its title and lead, which fit whatever follows them. So for a docs page the first thing in its text that is not a paragraph (the first heading, table, figure, diagram, list or example) must also show 40 px on the first screen of a wide window: a page may open on a paragraph or two, not on a screen of them. A phone is let off, since a title and a lead can fill one.
- The rule itself is `utils/foldVerdict.ts`. The room comes from `--first-screen` in the site's `site.css`.
