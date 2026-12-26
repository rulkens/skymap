# Famous Galaxy Curator

Local-only Vite dev tool for hand-curating thumbnails for the ~75-entry
Famous catalog. Run with `npm run curate-famous` from the repo root;
opens on http://localhost:5200 (see `tools/utils/io/devPorts.ts`).

## Installing StarNet2 (macOS)

1. Download `StarNet2T_MacOS.zip` from the StarNet++ project page.
2. Unpack somewhere outside the repo (e.g. `~/Downloads/StarNet2T_MacOS/`).
3. Copy the `starnet2` binary to `/usr/local/bin/starnet2` and the
   bundled `.dylib` files to `/usr/local/lib/`.
4. Note the path to `StarNet2_weights.pt` — the curator finds it via
   the `STARNET_WEIGHTS` environment variable.
5. Verify: `STARNET_WEIGHTS=~/Downloads/StarNet2T_MacOS/StarNet2_weights.pt starnet2 -i test.png -o out.png -s 256 -e`

The curator's `/api/process` and `/api/export` routes shell out to `starnet2`
and read `STARNET_BIN` (default `starnet2`) and `STARNET_WEIGHTS` (no default;
required) from the environment. Set them in the shell that runs
`npm run curate-famous`.

## Mock mode (no StarNet binary)

Set `MOCK_STARNET=1` to make `/api/process` and `/api/export` skip the spawn
and copy the input directly to the starless slot, stars included. Used by the
Playwright smoke test.

Without it, a missing `STARNET_WEIGHTS` is printed at server boot and those two
routes return an error. Everything else still works.

## Trace view

A hand editor for the structure of a galaxy: arms, spurs, filaments, bulge and bar, over its photo
and, where one exists, its dust map. Start the curator with `npm run curate-famous` and open
`http://localhost:5200/#trace` ("Trace" above the galaxy list).

The tools sit beside the image with their keys, and `?` lists them all
(`ui/trace/data/traceKeyHelp.constant.ts`). The main ones:

- `a` draws an arm (`↵` finishes it), `l` adds a point, `del` removes, `s` splits, `o` joins.
- Drag a point to move it, scroll on it to set its width.
- `r` adds a bulge or bar. `tab` hides the drawing to compare it with the picture.
- `⌘z` / `⇧⌘z` undo and redo, `n` / `p` step through galaxies. "Done" marks one finished.

**Saved work** goes to `data/seeds/galaxy_structures/<id>.json` (`GalaxyAnnotation`), written as
you work. A file holds only what you have said: the "done" mark, a disc you drew or an alignment, and
once you change any curve (or bulge or bar) all of that galaxy's curves (or outlines).

**A save that fails** turns "Saved" into "Not saved", with the reason under it. The view stays on that
galaxy until it is written: "Retry" sends it again. If the file changed since you opened the galaxy
(another tab, or an edit on disk), choose "Load the file" (drops your unwritten work) or "Keep mine"
(writes over it). A file that cannot be read is marked "unreadable" and is never written over.

### What the list shows

- **Photos.** Every curated galaxy, with no preparation: the photo is fetched from the recipe's source into
  the curator's source cache on first use. A galaxy whose recipe has no disk gets its disc drawn here (`y`).
- **Dust maps.** Rows of `data/seeds/galaxy_dust.seed.json` whose column map exists in
  `data/raw/galaxy-dust/<id>/derived/`. The seed comes with the dust pipeline; without it there are
  none, and a full disc is named by its folder.
- **Full disc.** A folder `data/raw/galaxy-dust/<id>/full/` (`photo.png`, `column.f32`,
  `column.json`, `coverage.u8`, `trace.json`), listed as `full-<id>`: light and dust out to the
  full radius, with fitted curves as its starting trace.

`data/raw/` is not in git, so a fresh checkout shows the photos only. The `full/` and `derived/`
folders are built by the galaxy dust pipeline (`tools/galaxy-dust/`, the arm fit in `fitArms/`),
which, with the seed, is on the unmerged `worktree-galaxy-dust-map-fidelity` branch. Until it lands, copy or link
prepared folders from a checkout of that branch.

### Formats

- **Automatic trace**, `trace.json` beside the maps (`derived/` for a dust row or the famous galaxy
  it matches, `full/` for a full disc):
  `{ "tracer": "<name and version>", "curves": GalaxyCurve[], "bulge"?, "bar"? }`.
- **Frames.** Curves are in the trace's disc plane (x along the major axis, y down, 1 = outer
  radius). On a famous photo the "turn" and "scale" sliders register that plane to the recipe's
  disk; a dust row's own image needs no registration.
- **Redrawing or re-aligning the disc** leaves corrected and drawn curves and ellipses where
  they lie on the photo; curves still as traced follow the disc. The same holds when the disk is
  changed in the Crop view; if it is removed there, the saved disc stands in as a drawn one.
