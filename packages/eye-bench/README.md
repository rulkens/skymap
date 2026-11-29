# Eye bench

A dev-only page for judging the eye Layer's look up close: the Layer's own renderer
(`src/layers/eye/globe/render/createEyeRenderer.ts`, shaders in `src/services/gpu/shaders/eye/`)
on a dark stage with a free orbit camera, plus one Panel with a pupil-radius Slider. The bench
only hosts the renderer; the look lives in the Layer. It is built like the MCPM workbench: React
shell, RTK slices, sagas, props-only components under `containers/`.

## Open it

- Its own server: `npm run eye-bench` (port 5900), page at `/`.
- The app's dev server, with no extra step: `http://localhost:<port>/packages/eye-bench/`.
- Left drag orbits, right or middle drag pans, the wheel zooms (the MCPM workbench's gestures).
- The query fixes the state, so a link reproduces a view: `?yaw=45&pitch=0&dist=60&pupil=2&labels=1`,
  plus `tx`, `ty`, `tz` for the pan target (mm from the eye centre). `&ui=0` hides the panel, for
  shots of the eye alone; labels stay. The address bar follows the state (debounced `replaceState`).
- Two camera arms, as in the app (`src/camera/`, the app's site arm with the site as data): the body
  arm orbits the eye (the keys above); the site arm is a turntable round a site, `site=fovea&heading=<°>&elev=<°>&range=<mm>`,
  plus `pe`, `pn` for a pan (mm east and north across the retina; a right drag slides it, up to the
  row's 3 mm, and the retina follows the pointer).
  The fovea's turntable pivots in the ganglion cell's nucleus, 0.5 mm temporal of the pit and
  64 µm under the retina's surface, a fifth of the way in from the envelope's top where no mitochondrion
  crosses the way in (`src/camera/data/ganglionPivotCellUm.constant.ts`; its label and double-click stay on the pit); its way in runs
  parallel to the optical axis through the nucleus. A double-click on the fovea, or the Fovea
  button, flies in: an orbit to straight above the nucleus, then a dolly down the way in through
  the pupil; the site arm takes over by the app's band test. The wheel from the whole eye slides
  the view sideways onto the way in by 13 mm. A double-click elsewhere on the eye flies back out
  the same way, and so does the wheel: from about 4 mm out the turntable eases onto the way in,
  upright and unpanned, at 13 mm the body arm takes over, and by the default distance it is back on
  the default view's axis. The turntable keeps above the retina. Sites are rows of
  `src/camera/data/siteFrames.constant.ts`.
- The panel is generated from the parameter table, `src/params/data/eyeParams.constant.ts`: one row
  per control or readout (id, label, section, kind, range, default, unit, link key). The panel, the
  link, the defaults and the store all read it, so a new knob is one row plus the renderer reading its
  id from `params.values`. Sections: Eye (pupil, labels), Model (the part tree, below), Cut (one plane: `cut=x|y|z`, `cutmm=<mm from the eye centre>`,
  `cutflip=1` keeps the other half, `cutedge=crisp|rounded|ghost` the edge: a knife edge, a rounded lip
  or a dithered fade past the plane; the shaders discard the removed half and draw the back faces
  as a dark inner wall, clear glass on the cornea), Lighting (the analytic windows or one of
  the HDR environments, `env=<id>`, and its turn about the eye's vertical, `envrot=<deg>`; an
  environment loads when chosen), Camera (reset), Passes (GPU ms of the eye, bloom
  and present passes where the device has `timestamp-query`, frame ms, fps, render size; and the
  app's bloom, `src/services/gpu/passes/encodeBloom.ts`, on the HDR scene before the tone map with
  the app's defaults: `bloom=0|1`, `bloomstr`, `bloomthr`).
- The Model section is one part tree, `src/model/data/modelParts.constant.ts`: Eyeball, Muscles, Iris, Lens, Ciliary
  body, then Retina with its Surface, Layers (OCT) and Cells; under Cells the Cone,
  the Bipolar cell, the Ganglion cell (Membrane, "Dendrites, axon", Mitochondria, Dense bodies, and the
  Nucleus: Envelope, Nucleolus, Chromatin) and Neighbours. Each row is a toggle whose link key is its id in lower case
  (`eyeball=0`, `retinalayers=1`, `cells=0`, `densebodies=0`); a row with rows under it is a fold with its
  pill in the header, and while it is off nothing under it draws and its rows are greyed, keeping their own values. The
  sidebar, the link, the eye's sub-layer switches, which cell file loads, each cell mesh, the chromatin, the neighbours,
  the cell labels and the Ganglion cell site all read it. The cell scene shows the ganglion's subtree
  (`BENCH_SCENES.cell.modelRoot`). The OCT patch still draws once the camera is inside the globe, whatever its row.
- Labels: the app's MSDF label renderer draws the names (`src/anatomy/render/createAnatomyLabels.ts`);
  the leaders and dots are the bench's own small renderer. Parts and anchors are data in
  `src/anatomy/data/eyeParts.constant.ts`. With Cells on, and in the cell scene, the same layout names the cells and
  their parts (`src/anatomy/data/cellLabels.constant.ts`): anchors come from the meshes once at load
  (`buildCellLabelSet`), so a rebaked file needs no code change. A cell label shows while its part is on, its
  anchor is not cut away or behind an opaque part, and the thing spans `CELL_LABEL_MIN_SPAN_CSS_PX`; a part's
  label waits until its cell's body is in the frame and spans `CELL_PARTS_MIN_SPAN_CSS_PX`; none shows from under
  the pigment epithelium. Inside the eye the text keeps off the disc round every drawn cell body on screen
  (`cellBodyDiscOf`), and in the eye the Axon's dot sits only where the retina's window shows it from every side.
- Scale bar: the app's `ScaleBar` and `computeScaleInfo`, measured at the orbit target (body arm)
  or the site (site arm), from tens of mm down to µm at the fovea (`src/utils/scale/scaleInfoOf.ts`).

Screenshots: `npm run shot -- '?yaw=45&pitch=0&dist=60&pupil=2#' --url http://localhost:<port>/packages/eye-bench`.

## Ganglion cell scene (spike)

**A spike, bench only:** the Model section's header picks the scene, Eye or Ganglion cell (`scene=cell`). The cell is one human
foveal ganglion cell from the HFseg1 EM data, baked by `scripts/bakeGanglionCell.py` (scripts/README.md) into
`public/data/eye/cells/ganglion-cell.glb`. HFseg1 states no data licence, so the file is local only: it is in no manifest, never
synced, and a checkout without it shows "Cell data not present" in the view. Nothing of it reaches the app or the eye Layer.

- Units: the scene counts in µm round the nucleus centre (`src/scene/data/benchScenes.constant.ts`): the same camera rows, cut
  and view maths as the eye, read in the scene's unit (`dist=250` shows the axon and dendrites, `dist=0.4` one mitochondrion
  close), the scale bar in real metres, the Cut position labelled µm. The scene has no sites, so no band hand-over and no fly-to.
- Parts and toggles: the ganglion's subtree of the part tree, the same rows and keys as in the eye (`membrane`, `dendrites`,
  `mitochondria`, `densebodies`, `nucleus`, `envelope`, `nucleolus`, `chromatin`). A cell file names only which GLB node holds
  which mesh (`CELL_ASSETS`); a mesh's look is its row in `src/layers/retinalCells/chain/data/cellMeshLooks.constant.ts`, and the part tree row
  that switches it names it in `meshes` (the Cone row its five). Rows of the eye alone hide here, and a section left empty goes.
- Colours (`src/layers/retinalCells/chain/data/cellPalette.constant.ts`, the "tissue" palette; its swatches `src/params/data/cellColours.constant.ts`):
  a swatch before a part's pill opens the system colour picker and recolours the part live; the reset beside it returns the
  default. One colour per palette entry, shared by the cell scene, the chain and the neighbours' ghosts; the five cone parts
  share the Cone row's swatch and toggle. Link keys, hex without `#`, written only off the default: `membranecol`, `dendritescol`,
  `envelopecol`, `nucleoluscol`, `mitochondriacol`, `densebodiescol`, `bipolarcol`, `conecol`, `chromatincol`
  (`mitochondriacol=3FA0E0`). The cell renderer reads
  each colour from a uniform slot it rewrites only on a change; the chromatin rebuilds its two pipelines.
- Renderer (`src/layers/retinalCells/chain/render/createCellRenderer.ts`): the eye's uniform struct, light (windows or environment) and tissue
  shading; its vertex stage (placement group, here the identity) and fragments are `src/services/gpu/shaders/retinalCells/cell/`.
  Opaque parts draw both faces: through a cut, a back face is the part's section, shaded flat on the plane's normal (a cap look,
  not a true cap: a part inside a cut part, the nucleolus in the nucleus, shows through its section). The membrane is a blended
  film drawn last, back faces then front.
- Switching scene resets the camera; the cell loads the first time its scene is shown (`state/cell/watchCellSaga`).

### Tones and surfaces

Both scenes, no switch: what a part gets is a field of its look (`CELL_MESH_LOOKS`: `tone`, `surface`, `synapses`).

- Tone per object (`tone`, `src/layers/retinalCells/tone/utils/cellVertexTone.ts`, `shaders/retinalCells/cell/tone.wesl`): on top of the swatch's
  colour, each piece shifts in OKLCH by up to L ±0.035, C ±15 %, h ±6°, so a pile of mitochondria reads as many objects.
  `piece` (mitochondria, dense bodies, the neighbour cells) gives each connected piece one random tone, hashed from its
  centroid at load; `drift` (membrane, dendrites, bipolar cell, cone) varies slowly over an 8 µm lattice, continuous where parts
  meet. The nucleus has none (its colour sits 0.048 ΔE_ok from the chromatin's), nor has the nucleolus. The largest shift stays
  under half the colour distance to any part it touches (`cellPalette.jitter.test.ts`). Four snorm8 bytes per vertex, worked out
  at load in the cell's load step (no asset bytes; about 22 ms on the chain and the cell, 10 of them finding the 1,656
  mitochondria), applied per vertex; it costs no measurable GPU time.
- Surface structure (`surface`, `shaders/retinalCells/cell/surface.wesl`): a height over the mesh's own µm point (eye mm holds only
  ~2 nm at 23 mm, a ninth of a nucleolar granule), bumped through its screen derivatives, no texture read; front faces only, so
  an inner wall seen from inside stays plain. Each term fades out once one of its cycles spans under 8 pixels and is gone at 4
  (`detailFade`), so nothing aliases; in a 1000 px tall view at 30° (0.54 nm per pixel per µm of range):
  - `nucleolus`: 0.3 µm bulges (±30 nm) and 18 nm granules (±3 nm); no membrane. Bulges to ~70 µm, granules from 8 µm in.
  - `lumps`, the dense bodies: ~50 nm subunits (±5 nm) and a 22 nm octave. From 23 µm in, full at 12 µm.
  - Nothing else: mitochondria, the cone's segments, fibre and body and the membrane are smooth at these scales, and the
    calyceal processes round the outer segment belong in the geometry, not here.
  - Not drawn: the nuclear pores (100–120 nm, 5–10 per µm²; von Appen et al. 2015, Nature). As solid Voronoi in this shader
    they cost 1.4–2 ms GPU with the nucleus filling a 3200 × 1800 view, against a 0.3 ms budget per view.
  - Cost, 3200 × 1800, nucleolus or dense body filling the view: nucleolus +0.5–0.7 ms GPU (relief 0.15, each octave ~0.2–0.3),
    dense bodies +0.3 ms; past their fade, the relief only.
- Synapse sites (`synapses`: the pedicle, the bipolar cell, the ganglion dendrites): the 60 contacts the dataset annotates
  (HFseg1's synapse table, both points of each, in the chain's sidecar `ganglion-chain.json`), each a soft darker, richer patch
  0.5 µm in radius, a per-vertex weight worked out at load. They are the data's contacts, not placed by us; a checkout without
  the sidecar draws the parts plain.
- Sources: nucleolus, Hernández-Verdún et al. 2010; dense bodies (RPE lipofuscin, none
  found for ganglion cells), Haralampus-Grynaviski et al. 2003 (PNAS); smooth outer membranes, Tanaka & Mitsushima 1984 and
  Microscopy 2024, 73:215; synapse counts, Vision Res ~1996 (cone ribbons, macaque).

## Cells in the eye

The Model section's `Cells` row (`cells=0` turns it off, under Retina, on by default) draws `public/data/eye/cells/ganglion-chain.glb`
(`scripts/bakeGanglionChain.py`, local only like the cell: HFseg1 has no licence) in the eye scene: one cone, the bipolar cell
it feeds and the ganglion cell that one feeds, at true size, the ganglion nucleus 0.5 mm from the fovea and 67 µm under the inner
surface. Its rows are the part tree's Cone, Bipolar cell, Ganglion cell and Neighbours; the cone's fibre, cell body and
segments are not in the EM data and the bake models them (their ⓘ says so). Off, the eye draws and moves exactly as without it.

- Place: `src/layers/retinalCells/chain/data/eyeFromCell.constant.ts`, a copy of the bake's `eyeFromCell` (a parity test checks it against the
  sidecar where the bake is present). The same renderer as the cell scene, with that map in its placement group.
- Precision: the mesh stays in its own µm. `cellClipFromEye` folds the eye's view and lens with the map in f64, so clip space
  never adds 23 mm to a micrometre in f32; the light and the cut read the eye-frame position, good to ~2 nm. Same pass, same
  depth buffer as the eye. The near plane comes to half the turntable's range (`siteNearCapMm`), 15 µm at the 30 µm standoff;
  nearer, inside the cell, as the square of the range (17 nm at 1 µm), so the chromatin round the camera is not cut away.
- Camera: the `ganglion` site (`site=ganglion&range=<mm>`, to 0.01 nm in the link) is the Cells layer's: it takes the camera
  only while Cells is on. The Camera section's "Ganglion cell" turns Cells on and flies in by the fovea's pupil (the site's `via`).
  It is the fovea turntable's next rung, about the same nucleus: wheeling in, it takes over at 0.8 mm. Its orbit is free, under
  the retina and over the top (`elev` from -180 to 180); wheeling out, from 0.42 mm it lifts the camera up over the cell, which
  hands it back to the fovea at 1.6 mm. The wheel goes on into the nucleus to 20 nm (`range=0.00002`), the cell scene's closest
  look, at one rate all the way (23 mouse notches a decade); a right drag slides up to 0.4 mm, to the cone. The scale bar reads µm.
- Seeing it: the cells lie inside the retina, under the OCT patch (drawn whenever the camera is inside the globe). While Cells is
  on the retina in front of them along the line of sight is not drawn (`EyeDrawFlags.tissueWindow`, `chainTissueWindow`,
  shaders/eye/tissueWindow.wesl): a clean window within 60 µm of the chain; the inner layers clear round it down to the pigment
  epithelium, which never opens and is the floor, coloured from the fundus map and lit by the inside lamp held on its own
  sphere (`fundusFloorRadiance`), so it keeps its light as the camera dips into the retina. Over the 90 µm past the opening
  the surface eases into the floor its pixel would show (`retinaPatchFloorSeen`, the floor's own shading), so the opening has
  no edge. A grazing look through the window that leaves the patch by its side wall before the floor takes the same floor
  shading, so a slant view has no wedge. From inside the tissue (the view from below) the inner surface shows the innermost
  band, lit by the inside lamp. Nothing is drawn in the window, so the cells draw after the whole eye.
- Fade-in: the chain comes in over `CELLS_FADE_BAND_MM` (the app's `FadeBand`, read by its `fadeBand`), none at the fovea's 2.8 mm arrival, whole
  by 2 mm from the nucleus (`chainRevealOf`); the window's reaches grow with it, so the cells are revealed by the opening, not
  blended. At 0 the chain, its window, neighbours, chromatin and labels are skipped: the frame is Cells off's, pixel for pixel.
- Neighbours (`neighbours=0` turns it off, under Cells, on by default): four more chains from the same data, two toward the
  pit and two away along the radial axis, so the chain is the middle of five (`public/data/eye/cells/ganglion-neighbours.glb`,
  `scripts/bakeChainNeighbours.py`, ~69k triangles with their modelled cones, outlines only, fetched once the chain is built while the row is on). Drawn as rim-only
  ghosts (`shaders/retinalCells/cell/ghostFragment.wesl`: clear head-on, outlined at the silhouette, no reflection) in the chain's
  colour for each cell type (`NEIGHBOUR_PARTS` reads the chain's parts), six blended draws before the chain's own films. They lie
  within ~47 µm of the chain's path, inside the window, so it needs no change.

## Chromatin in the nucleus

The Model section's `Chromatin` row (`chromatin=1`, under Nucleus, off by default, both scenes) fills the ganglion nucleus with a generated
1 µm cube of chromatin (`public/data/eye/cells/chromatin-cube.bin`, `scripts/bakeChromatinCube.py`): 72 630 nucleosomes, their
linker DNA and the cohesin, CTCF and Pol II placed with them. Off, both scenes draw exactly as without it. On, the envelope is a
film over its inner wall in a dark lime (standing for the chromatin deeper than is drawn), and the chromatin draws between the
cell's opaque parts and its films (`src/layers/retinalCells/chromatin/render/createChromatinRenderer.ts`, shaders `retinalCells/chromatin/`).
In the eye it comes in over `CHROMATIN_FADE_BAND_MM` (the app's `FadeBand` through `chainRevealOf`): none from 40 µm off the
nucleus, whole by 20 µm. Its items shrink in together (`ChromatinFrame.reveal`, opaque, no sorting) while the solid envelope
fades over its film by the pass's blend constant; at 0 the chromatin is not planned or drawn and the frame is Chromatin off's,
pixel for pixel. The cell scene shows it whole.

- Repeat: the cube tiles the cell's µm lattice, each tile one of the 24 cube turns (never a mirror, which would wind the DNA the
  wrong way), picked by a hash of its corner; only tiles over the envelope exist, and items keep to it and out of the nucleolus by
  a 0.1 µm mask built from the meshes at load (`buildNucleusMask`). The cube does not join up across its faces: seams are not
  continuous chains, only the statistics carry over.
- Close up (`shaders/retinalCells/chromatin/nucleosome.wesl`): within 150 nm a nucleosome is a small mesh made from the vertex
  index, one instance per item of the near chunks: a histone core (plum, `CHROMATIN_COLOUR`) and the DNA (lilac,
  `CHROMATIN_DNA_COLOUR`) wound round it along the 1KX5 centreline fitted by the generator's `fit_superhelix.py` (radius 4.22
  nm, 1.81 turns end to end, the literature's 1.65 for the core's own 147 bp; pitch 2.39 nm, Luger 1997), flaring out to the
  points where its linkers start, so the DNA runs on into the linker ribbons. From 150 to 300 nm its vertices slide onto the
  ellipsoid and its colours onto the painted split (DNA band, core faces, the groove between the two turns), and from 300 nm
  the plain impostor takes over, painted the same. Machines stay yellow ellipsoids of their PDB shapes.
- From far: a growing item takes the shape of its neighbourhood, the principal axes of its 12 nearest nucleosomes (the chain's
  local run, aspect capped at 4), so the far chromatin reads as grains and short strands where the chain runs, not round balls.
  Past 1 µm it also thins by place (`buildRimKeep`, `CHROMATIN_RIM_UM`): all of it against the envelope or the nucleolus,
  easing to half 0.3 µm in. ChromEMT measures 37-52 % chromatin by volume against the envelope and 12-21 % inside (Ou
  et al., Science 2017, doi 10.1126/science.aag0025); cryo-ET of human T cells shows a ~50 nm nucleosome-packed layer under it
  (bioRxiv 10.1101/2025.04.09.647790). A ganglion nucleus is large and pale, so the low end of that ratio, about 2.
- Shading between items: each item's light is 1 − k × the chromatin volume fraction round it (within 30 nm near, within 74 nm
  far: the sphere of ChromEMT's 120 nm cube), baked per item, so dense patches sit darker and depth reads.
- Levels of detail (`src/layers/retinalCells/chromatin/data/chromatinLod.constants.ts`): within 1 µm every item and each linker as a 2 nm ribbon;
  farther, a chunk keeps the share (1 µm / d)² of its shuffled items, grown by d / 1 µm (to 16 times), so the cover per solid
  angle stays; a thinning item shrinks away rather than pops. The CPU culls tiles by frustum, cut and the chromatin in front of
  them (past 1.5 µm of it a tile is taken as hidden), chunks within 3 µm too; nothing per item. Items shrink away over the last
  third of that depth (the plan hands each tile its empty stretch of sight line), so no tile pops at the limit. A handful of
  instanced draws, the meshes first.
- The file (`CHROMATIN_CUBE_VERSION` 2, 12 words an item, ~3.5 MB): centre, kind with linker flag and near density, rotation,
  linker ends, the far shape's rotation and axis ratios with the packing density. Built from the generator's scene data, which
  places PDB 1KX5 nucleosomes (Davey et al., J Mol Biol 2002, doi 10.2210/pdb1kx5/pdb, CC0) and the machines' PDB shapes.
- Precision: items are nm round their tile's centre; each tile's clip matrix is folded in f64 from the cell's
  (`writeChromatinTile`), so a bead 0.4 µm from the camera in the eye lands within 0.001 nm of the f64 answer
  (`chromatinPrecision.test.ts`), where the eye's f32 mm frame would put it up to 2 nm off.

## Layout

- `src/store/` store factory, root reducer and saga, typed hooks (react-redux only here and in App).
- `src/params/` the parameter table and what derives from it (link parse and write, defaults, clamps).
- `src/state/` `paramsSlice` (every table value; gestures arrive as raw pixel deltas and it owns the camera
  maths and limits), `loadSlice`, `foldsSlice` (which panel sections and groups are open), and sagas
  (`load/watchLoadSaga`, `load/watchEnvironmentSaga`, `url/watchUrlSyncSaga`, and
  `folds/watchFoldsSaga`, the one place that touches localStorage: key `skymap.eyeBench.folds.v1`).
- `src/anatomy/` the part table, anchors, label layout and the label and leader renderers.
- `src/render/` presenter, GPU pass timer, the load and per-frame draw. `Viewport` owns the rAF loop
  and reads the store each frame; the GPU objects live in a `resources` bag the store cannot hold.
- `src/ui/` props-only components; `containers/` holds every store touch. The panel is a sidebar on
  the MCPM workbench's grid (`ui/params/panelGrid.module.css`) and shared tokens, blurred over the
  full-window canvas. It reports how far it covers the canvas (`state/cover/coverSlice`, the app's
  `useViewCover`); the app's lens shift then centres the view in what is left, and the labels keep
  to it. In a window 768 px or narrower it stacks under the canvas and covers nothing.
- `tests/conventions/eyeBenchBoundary.test.ts` lists the few files the bench may import from outside
  itself and `packages/shared`: the eye slot and environment URLs, the pupil bounds, `Select`, the app's label renderer, scale bar and bloom, its present and leader shaders.

## Inputs

The same files and the same loading path as the app's eye Layer: `createEyeSlot`
(`src/layers/eye/globe/load/createEyeSlot.ts`) fetches the model and maps through `dataUrl`,
builds the renderer when it commits and destroys it on release; `src/render/loadEyeBenchGpu.ts`
loads that one slot. The files are `public/data/eye/` (built by `npm run build-eye` from
`data/raw/eye/`, see `docs/DATA.md` "Eye"), served by the dev server like any app data and
resolved through the data manifest. A missing file is the slot's error state, shown on the page.

- `eye/whole-eye.glb`: the whole-eye model (1 unit = 1 mm, +z out of the eye, cornea apex at the origin),
  `whole_eye.py`'s shell export: cornea, sclera and optic nerve in node `outer shell`, muscles in nodes of their own.
- `eye/iris-polar-relief.png`: the iris as a polar strip; RGB colour, alpha relief.
- `eye/sclera-disc.png`: the sclera disc map; RGB the deep albedo, alpha the superficial vessels (relief and blood).
- `eye/env/<id>.json` and `<id>.cube.f16`: the HDR environments (Poly Haven, CC0; the panel shows
  the credit while one is chosen), loaded on demand through `eyeEnvironmentUrls`.

The Python generators for the maps and environments are in `scripts/` (how they are made:
`scripts/README.md`).
