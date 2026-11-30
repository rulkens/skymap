# Cell pipeline: from a chain candidate to the bench's cell files

The eye bench's Cells row draws one real chain of human foveal cells (cone → midget bipolar →
midget ganglion cell) from the HFseg1 electron-microscope volume, with the ganglion cell's inside and
ghost chains round it. This folder turns a **candidate file** (three cell ids and the ring sizes) into
everything the bake needs, stage by stage, each stage cached on disk so a rerun skips finished work.

**Licence, hard rule.** HFseg1 states no data licence. Its tables, meshes and image, and everything
made from them (every file under `data/raw/eye/cells/` and `public/data/eye/cells/`), are local look
development only: never committed, synced or uploaded. Git holds the scripts, the candidate files,
this README and placement numbers. The MitoNet weights are third-party and downloaded, never committed.

## Run

```bash
P=data/raw/eye/cells/_venv/bin/python         # requirements.txt
M=data/raw/eye/cells/_venv-mitonet/bin/python # requirements-mitonet.txt (MitoNet only)
cd packages/eye-bench/scripts/cells
$P -I runCandidate.py candidates/onMidget-276137631.json --mitonet-python $M --publish  # ~75 min cold (mitoNet is half of it)
$P -I useCandidate.py offMidget-273476825                                       # switch the bench to another baked candidate
$P -I runCandidate.py candidates/<name>.json --only nucleus --redo              # rerun one stage
$P -I runCandidate.py candidates/<name>.json --from mitochondria                # it and all after it
```

A stage finished is marked by `<cache>/done/<stage>.json`, which also holds its sanity numbers
(volumes, counts). Rerunning a stage through the driver clears the marks of every stage that reads
its outputs. A stage script also runs alone (`$P -I stages/deriveNucleus.py candidates/<name>.json`)
but then clears nothing downstream.

**Add a candidate**: copy a file in `candidates/`, put in the cone, bipolar and ganglion cell ids
(a real chain, see below; `fetchCells` refuses anything else), keep or change the rings, run it with
`--publish`. The file's name is the candidate's name and its cache folder's. A ring's `look` is `near`
or `far` (`bake/bakeChainNeighbours.py` `RING_LOOK`); a ring may list `bipolars` instead of being
picked (the first candidate's hand-picked four).

```json
{
  "label": "what it is",
  "chain": { "cone": "…", "bipolar": "…", "ganglion": "…" },
  "rings": [
    { "name": "ring1", "look": "near", "distanceUm": [15, 30], "count": [7, 8], "ganglionLod": 0 },
    { "name": "ring2", "look": "far", "distanceUm": [45, 70], "count": [12, 16], "ganglionLod": 1 }
  ]
}
```

## Stages

| Stage          | Script                          | Reads                                  | Writes (in the candidate's cache)                                                |
| -------------- | ------------------------------- | -------------------------------------- | -------------------------------------------------------------------------------- |
| `cells`        | `stages/fetchCells.py`          | candidate                              | `chain.json`, `body/cellBody.npz`, `synapses/*.bin` (+ lod 0 meshes in the pool) |
| `rings`        | `stages/pickRings.py`           | tables, pool                           | `rings.json` (+ the ring cells' meshes in the pool)                              |
| `em`           | `stages/fetchEm.py`             | `body/`                                | `em/box40.npz` (the cell body, 40 nm), `em/stack20.npz` (the cell, 20 nm)        |
| `nucleus`      | `stages/deriveNucleus.py`       | `em/`                                  | `nucleus/nuclearEnvelope.ply`, `nucleus/nucleolus.ply`, `nucleus/mask80.npz`     |
| `mitoNet`      | `stages/segmentMitochondria.py` | `em/stack20.npz`, `_models/`           | `mitochondria/labels20.npz` (every mitochondrion in the stack)                   |
| `mitochondria` | `stages/deriveMitochondria.py`  | `em/`, `nucleus/`, `mitochondria/`     | `mitochondria/mitochondria.ply`, `mitochondria/labels20Cell.npz`                 |
| `denseBodies`  | `stages/deriveDenseBodies.py`   | `em/`, `nucleus/`, `mitochondria/`     | `denseBodies/denseBodies.ply`                                                    |
| `surfaces`     | `bake/surfaceCells.py`          | the organelles, the chain's meshes     | `surfaces/surfaces.npz` (every real part surfaced, round the nucleus)            |
| `chain`        | `bake/bakeGanglionChain.py`     | `surfaces/`, `chain.json`, `synapses/` | `bake/ganglion-chain.glb` + `.json` (Blender decimates)                          |
| `neighbours`   | `bake/bakeChainNeighbours.py`   | `rings.json`, the chain's sidecar      | `bake/ganglion-neighbours.glb` + `.json`                                         |
| `pivot`        | `bake/searchGanglionPivot.py`   | `bake/ganglion-chain.glb`              | `bake/pivot.json` (the turntables' pivot, ~12 min)                               |
| `placement`    | `bake/writePlacement.py`        | `bake/`                                | `bake/chainPlacement.json`, `bake/benchPlacement.json`                           |

Every PLY is binary, float32, µm in the volume frame.

## Publish

`useCandidate.py <name>` (or `--publish` on the driver; it refuses a cache whose `placement` stage is not marked done) copies `<cache>/bake/`'s four cell files into
`public/data/eye/cells/` (git-ignored) and its two placement files into the committed
`src/layers/retinalCells/chain/data/chainPlacement.json` (the eye map `EYE_FROM_CELL`, the window's
path `CHAIN_PATH_UM` and open reach, the ghost nodes `NEIGHBOUR_PARTS`) and
`packages/eye-bench/src/camera/data/benchPlacement.json` (`GANGLION_PIVOT_CELL_UM`, Blender's fovea
point). They hold placements and names only. The parity tests compare them with the published
sidecars, so commit the placement files whenever you publish another candidate. Each candidate's bake
stays in its cache: switching back is `useCandidate.py` with the other name. In a worktree whose
`public/data` links to the main checkout, publishing changes the main checkout's bench too.
`offMidget-273476825/bake/` holds the set as shipped before the pipeline (with its pivot), so it
restores that picture exactly; `shipped/` keeps a second copy and `rebake-check/` its rebake.

## Cache layout (`data/raw/eye/cells/`, git-ignored)

```
hfseg1-tables/          cells.parquet, the synapse graph's edges (shared)
meshes/                 hfseg1_<type>_<id>_lod<N>.ply, every cell any candidate used (shared)
_models/MitoNet_v1.pth  third-party weights (shared)
<candidate>/            chain.json, rings.json, body/, synapses/, em/, nucleus/, mitochondria/, denseBodies/, surfaces/, bake/, done/
hfseg1-*/               the first bakes' hand-run downloads; the pool adopts their meshes by hard link
_venv/, _venv-mitonet/  the two interpreters (Run, above), rebuilt from the requirements files
```

**Size limit: 6 GB** (the owner, 2026-11-30; it was 4 GB), counted as `du -sh` reports it (GiB, a hard
link once) over everything but the two `_venv*` folders: they are tools, not data, and a new
interpreter rebuilds them. On 2026-11-30, with two candidates baked, the data is 3.9 GB and the
whole folder 5.5 GB (the interpreters 1.6 GB). Each candidate's own folder holds 0.5-0.75 GB, and
its cells' meshes join `meshes/`; check the size before baking another.

## What the code assumes

- **Units and axes** (`lib/hfseg1.py`): table and synapse points are x, y in 10 nm, z in 50 nm
  sections; meshes come in nm and are stored in µm; image and segmentation voxels are 20 or 40 nm in
  x, y and one section in z. Depth is +y (toward the vitreous), the retinal plane x-z, the pit at -x.
- **Real chain** (`lib/chains.py`): mutual strongest partners, cone → bipolar ≥ 10 synapses,
  bipolar → ganglion ≥ 15; FMB bipolars pair with OFF midgets, IMB with ON midgets.
- **Rings** (`stages/pickRings.py`): real chains only, one per cone and per ganglion cell over the
  centre and every ring; a chain's place is the mean of its three table somata in x-z. Picked
  farthest-first in angle; somata within 8 µm of a block face are skipped before any download, and
  a chain with a cell cut by a face is rejected after its meshes are checked.
- **Block faces** (`lib/blockFaces.py`): the x faces measured off the segmentation at eleven
  sections, the z faces its first and last section. A cone may leave by the pit-side face (its Henle
  fibre; the bake models the rest); nothing else may touch a face. The y faces are not checked: the
  inner one lies inside the ganglion cell layer and cuts every ganglion cell's axon.
- **Cell body** (`lib/cellBody.py`, stage `cells`): where a ball 5 µm across fits inside the lod-0
  mesh (0.3 µm voxels, largest such piece), swept back out. Measured once and read by everyone who
  needs it — the EM box and the bake's body/dendrite split — because two stages guessing it apart both
  guessed wrong on candidate A (`onMidget-276137631`: 16.5 × 24.6 × 17.1 µm, against 14.1 × 19.2 × 16.8 µm
  for `offMidget-273476825`).
- **EM box** (`stages/fetchEm.py`): the measured cell body with a 1 µm margin, so no face of it cuts
  the body. Each of the six faces is then checked against the body as segmented, and the stage refuses
  if one still cuts it; a dendrite or the axon leaving through a face carries no body voxels and passes.
  Before, a fixed 20 µm cube on the table's soma point cut 5.8 µm off candidate A's body, and the
  organelles inside stopped at that plane.
- **Meshes** (`lib/meshPool.py`): a level finer than asked is used when on disk, never a coarser one;
  cones and bipolars have lod 0 only.

## Organelles: how each is found

- **Nucleus**: smooth chromatin texture inside the cell (local standard deviation under Otsu's
  threshold, 80 nm), then the nuclear envelope traced on the 40 nm image: each vertex of the mask's
  surface moved along its normal onto the darkest line within 0.3 µm, trusted by that line's contrast.
- **Nucleolus**: the darkest body inside the envelope, grown into its still-dark rim.
- **Mitochondria**: MitoNet v1 section by section on the 20 nm stack, linked across sections (IoU
  ≥ 0.25, at least 3 sections); kept when half inside the cell grown 100 nm; then restored whole
  through the holes the segmentation leaves in the cell where a matrix is.
- **Dense bodies**: voxels darker than their surroundings by a fixed share of the cell's own
  cytoplasm median grey (the first extraction's cut, its darkest 0.5 %), away from membrane, nucleus
  and mitochondria, in compact pieces 0.3-0.8 µm across.

## Sources

- HFseg1: Y. J. Kim et al., HFseg1 (20250805), Human Foveal Retina, NeuroMaps
  (`neuromaps.app/projects/human_fovea_hfseg1`). Segmentation `gs://dacey-human-retina-001-segmentation/seg-export-250805`,
  image `gs://dacey-human-retina-001-alignment/img/v1`, tables and synapses on the NeuroMaps bucket
  (`lib/hfseg1.py`). Anonymous reads; no data licence stated.
- MitoNet v1: R. Conrad and K. Narayan, "Instance segmentation of mitochondria in electron microscopy
  images with a generalist deep learning model trained on a diverse dataset", Cell Systems 14 (2023);
  weights from Zenodo record 6861565 (`MitoNet_v1.pth`, CC BY 4.0), run with empanada 0.1.7
  (BSD-3-Clause). Credit both wherever a mitochondrion it found is shown.

# Bake details

## The ganglion cell: stages `surfaces` and `chain` (`bake/surfaceCells.py`, `bake/bakeGanglionChain.py`)

The bench's Cells row (packages/eye-bench/README.md, "Cells in the eye") draws the published candidate's ganglion cell from the HFseg1
electron-microscope data with the cone and bipolar cell that feed it. **HFseg1 states no data licence:
its inputs and the baked GLB are for local look development only; never commit, sync or upload them.** The GLB lands in
`public/data/eye/cells/` (git-ignored, in no manifest).

Inputs, all from the candidate's cache: the cell's lod-0 mesh (pool), `nucleus/nuclearEnvelope.ply`, `nucleus/nucleolus.ply`,
`mitochondria/mitochondria.ply` and `denseBodies/denseBodies.ply` (µm, volume frame). `surfaces` surfaces every real part and
caches it (`surfaces/surfaces.npz`); `chain` decimates (Blender 5.x, `bake/blender/decimate_cell_parts.py`), models the cone and
writes `bake/ganglion-chain.glb` + `.json`.

What it does: the raw nucleus's volume centroid becomes the origin. Each part gets one of two surfaces, chosen in one table,
`SURFACE_OF` (the owner's ruling after a two-round trial, 2026-11-29):

- **Cell walls** (this cell, and the chain's bipolar, pedicle and ghost neighbours): voxel re-surfacing. The raw shell (holes and
  cavity linings) is marked into 0.15 µm voxels (0.3 for the ghosts), closed over 2 voxels, filled, kept as its largest piece,
  smoothed by a 0.6-voxel Gaussian and re-surfaced by marching cubes at the half level. No mesh piece is dropped before the
  voxels: the raw meshes come in unwelded chunks, and dropping small pieces cut candidate A's dendritic tree off at a chunk
  corner (its largest voxel piece was then the soma and axon alone). Smooth, but up to half a voxel (0.075 µm)
  outside the raw surface: +22 % volume on the ganglion cell, +35 % on the bipolar, +20 % on the pedicle. The cleanup below,
  tried on the walls, tore the thin dendrites and pitted the see-through film round each mitochondrion.
- **Organelles** (nucleus, nucleolus, mitochondria, dense bodies): `meshCleanup.py` ("C2"), which moves no vertex until the
  last step: chunk seams welded (identical positions merged), doubled and zero-area faces dropped, faces on an edge shared by
  three or more cut out, holes of up to 60 edges capped; an inward-wound piece nested in another (a cavity) dropped, one meshed
  inside out flipped. Then a Taubin smoothing (no shrinking) takes the 50 nm section steps: eight passes in z alone, two in all
  three axes. Volume stays within 1 % of the data's. Mitochondrion pieces under `MITO_FRAGMENT_UM3` (0.002 µm³, 115 of 1,629,
  0.02 % of the volume) are segmentation fragments and dropped.

So the true-size organelles sit inside the fatter wall: no mitochondrion or dense-body vertex lies outside it (99 % of the
mitochondria's keep 0.24 µm from it); the nucleus crosses it on 0.65 % of its vertices, by at most 0.1 µm, where its own
segmentation runs past the cell's (the voxel-only bake before the trial did the same). Every piece is then wound outward. The
faces round the cell body are `membrane`, the rest `dendrites` (the two meet open, edge to edge): the body is the one the `cells`
stage measured (`lib/cellBody.py`, above), plus any bump off it that reaches no farther out than it (`surfaceCells.body_faces`).
A fixed 12 µm sphere before cut candidate A's cell body. The axon initial segment — the first `AXON_INITIAL_SEGMENT_UM`
of the axon out of the body, measured off the measured body — is `membrane` too, so the axon does not go solid the moment
it leaves; the axon is the process running toward the vitreous (+y), as `writePlacement.py` also reads it.

The chain bake fails, before writing anything, when a link of `chain.json` misses more synapses than a reshaped cell may
(a site touches when each point is inside its cell as baked or within 1 µm of it): the greater of two sites and a tenth of
the link. A cell that lost the branch its synapses sit on misses the whole link, which is what the gate is for. The log
says how many missed, and the sidecar's `synapsesOut.reached` and the `chain` done mark carry the counts. Blender collapses each part to its
budget, and the GLB carries float32 POSITION and area-weighted NORMAL, uint32 indices, one untransformed node per part, in µm:
the format `parseEyeGlb` reads. Its vertices are numbered in the order the faces first use them (`face_ordered`): the welded
cleanup leaves them sorted by position, which slowed the bench's load-time tone pass.

### The chain that feeds it

The cell with the one cone and one bipolar cell that feed it, in the cell's frame (`ganglion-chain.glb` + `ganglion-chain.json`
beside it; same licence rule). From the HFseg1 synapse graph (`chain.json`); for the default, `onMidget-276137631`: cone
504403158271061960 → invaginating midget bipolar (IMB, ON) 504403158269953422, 21 synapses (3 more from other cones) → the
cell, 50 of its 58 bipolar synapses. For `offMidget-273476825`: cone 504403158274415827 → flat midget bipolar (FMB, OFF)
504403158270893700, 20 synapses and the bipolar's only cone → the cell, 40 of its 47 bipolar synapses. None is proofread.

```bash
$P -I runCandidate.py candidates/<name>.json --only surfaces,chain --redo  # ~6 minutes, byte-identical on a re-run
```

The bipolar and cone meshes come from the pool, and `synapses/{pre,post}_<id>.bin` (`fetchCells`) are the synapse layer's
unsharded relationship files (`rel_pre_synaptic_cell/<id>`, …), line annotations whose point A is the presynaptic side.
Shared by every candidate: `data/raw/eye/cells/hfseg1-chain/ref_v5.json`, the v5 block placement (block µm to the v2 frame: µm
round the pit, X nasal, Y inferior, Z deeper from the pit's ILM) with the modelled cone's sizes (`dims`), and the OCT sidecar
`public/data/eye/retina-oct.json`.

The ganglion parts are the ones above, renamed `ganglion<Part>`; the bipolar and the pedicle are surfaced as its membrane.
HFseg1 holds the cone's pedicle and at most a stub of its Henle fibre (49 µm on the default chain, none on
`offMidget-273476825`), so the rest of the fibre, the soma, inner and outer segment are modelled (`kind: modelled` in the
JSON) by the v5 recipe: fibre from where the real cell ends toward the pit, soma 150 µm from the pit plus as far as its
pedicle lies beyond the recipe's reference pedicle (`soma_farther_um`: 53 µm on the default chain), segments from the OCT's
IS/OS and RPE boundaries there. The JSON's `eyeFromCell` is a rigid fit (rotation and 1/1000) to the exact map the OCT patch lays a scan
column by, over every part's vertices (so a reshaped cone moves it slightly); its residual is listed.

After the chain, the `pivot` stage (`bake/searchGanglionPivot.py`, ~12 min) searches the camera pivot, whole envelope
first, then a refine round the best, and `placement` (`bake/writePlacement.py`) writes the numbers the code needs before any
file loads; `useCandidate.py` publishes them with the files (section "Publish" above). No number is copied by hand.

### The modelled cone: `bake/modelledCone.py`

Real: the pedicle and any Henle fibre stub (HFseg1). Modelled: everything else, as one surface swept along one centreline and cut into the four parts
`coneFibre`, `coneSoma`, `coneInnerSegment`, `coneOuterSegment` (each part closes with a dome inside its neighbour, so they meet
without a step). The sizes are a human cone on the foveal slope (its segments sit 0.22 mm from the pit on the default chain); the module's `SOURCES`
(copied into the JSON's `modelledCone.sources`) carry the citations, each constant names its source key.

- **Outer segment**: a slender rod, 1.3 µm across at the base narrowing to 0.8 at a rounded tip (~40 % taper, Borwein 1980).
  Its length is the eye's OCT, IS/OS to 0.5 µm short of the RPE (51 µm here), longer than histology's 25-45 µm (Yuodelis &
  Hendrickson 1986, Jonnal 2017), kept so it fills the drawn layer. A connecting cilium (0.25 × 1 µm, Spaide & Curcio 2011)
  bridges the gap to the inner segment at the rim.
- **Inner segment**: 32 µm from the ELM to IS/OS. The ellipsoid (outer 20 µm) swells to ~2.7 µm across (Scoles 2014: 3.0 µm at
  1°) and narrows to the cilium; the myoid is ~2 µm across and pinches slightly at the ELM (Spaide & Curcio 2011, Curcio 2011).
- **Soma**: an ovoid bead 7 µm long, 4.5 µm across, blunter toward the segments and drawn out into the axon. It hangs 19 µm
  inward of the ELM on a thin fibre, a displaced foveal nucleus (Curcio 2011: 0-20 µm). Its centre is the v5 landmark.
- **Henle fibre** (230 µm modelled, 224 µm sideways, on the default chain): leaves the soma straight up, bends sharply, then
  runs nearly parallel to the ELM (a few degrees, Sjöstrand 2012) and joins the real stub's cut end along its heading, or,
  with no stub, the pedicle from the side, flaring from ~0.9 to 2 µm radius over its last 6 µm and ending 2 µm inside it. Its radius, swell, flare, sideways wander and its last 50 µm climbing ~4.5 µm into the pedicle are
  measured on four other LM cones' Henle stubs in the same block (45-60 µm each: radius 0.78-1.18 µm, ±15 % over 8-20 µm,
  flare 3.6 → 1.0 µm over 4-6 µm, ~5° to the ELM, wander 5-15 µm per 50 µm); none of their geometry is copied.

Depth: the block sits ~37 µm too deep in this eye (the donor retina is ~1.3× thicker), so the fibre keeps the donor's relation to
its pedicle and runs 27-33 µm above the ELM, within the drawn outer nuclear band, rather than diving from the Henle layer. The
wander, swell and cross-section harmonics are seeded, so a re-run is byte-identical.

Relief (`RELIEF_OCTAVES`): the real Henle stubs, voxel re-surfaced as the pedicle is, are rough by ~20 nm at 0.5 µm and
~33 nm at 1 µm (rms distance of each point from a quadric fitted over its neighbours within that radius facing within 45°;
the drawn facets split flat to 0.12 µm first, so a coarse mesh is measured as it draws); smooth modelled parts read as plastic
beside them. Every part but the cilium gets two octaves of seeded plane waves (0.66 µm at 46 nm rms, 1 µm at 28 nm), a
function of position so parts that meet share it, on rings 0.33 µm apart along and round: they measure 16-19 and 30-36 nm.
On `offMidget-273476825`'s cone that took the four parts from 3,664 to 44,484 triangles (1.1 MB of the chain's 14.0 MB); rings
0.25 µm apart carrying a 0.5 µm wave match as well at 77,508.
The neighbours' cones (below) are the same recipe with their own seeds and sizes.

## The ghost chains: stage `neighbours` (`bake/bakeChainNeighbours.py`)

The rings of `rings.json` (`pickRings`) as context (`ganglion-neighbours.glb` + `.json`, same licence rule), in
`ganglion-chain.glb`'s frame (its origin read from `ganglion-chain.json`), so `EYE_FROM_CELL` places them too. A ring's `look`
(candidate file) picks its voxel, triangles and nodes (`RING_LOOK`): `near` as below, `far` at 0.45 µm voxels, half the
triangles, no soma tiering, in `farNeighbour*` nodes. The default candidate has 24 chains: 8 `near` within 15-30 µm and 16
`far` within 45-70 µm. `offMidget-273476825`'s one ring is the four chains first picked by hand (listed by bipolar in its
candidate file): the two nearest the main chain's line on each side along the radial axis.

```bash
$P -I runCandidate.py candidates/<name>.json --only neighbours --redo  # a few minutes, byte-identical on a re-run
```

Input: the ring cells' pool meshes (`hfseg1_<type>_<id>_lod<N>.ply`, CloudVolume `mesh.get(id, lod=N)`, µm), the chain's
`ganglion-chain.json` and the OCT sidecar. A `near` cell is the chain bake's voxel surface at twice its voxel (0.3 µm,
`SURFACE_OF`), decimated to 3k (cone foot), 5k (bipolar), 7k (ganglion) triangles; one node per type per look. No
organelles, no synapse sites. None of the cells is proofread.

**Modelled cones.** HFseg1 holds each cone's foot and at most a stub of its Henle fibre (the block's edge cuts the rest); the
rest is modelled by the chain cone's recipe (`modelledCone.py` through `bakeGanglionChain.placed_cone`) and joins `neighbourCones`.

- Where the real cell ends: read in 1 µm slices back from the block's cut; slices narrower than 1.6 µm in radius are fibre.
  Where the cut goes through the pedicle (2 of the default's 24 cones) there is none: the fibre leaves the cut face as a
  stubless chain cone's does, at the block's measured stubs' mean heading and radius. Where a stub is kept, the modelled
  fibre goes on from the stub's cut end along the stub's own heading (fitted over its last 10 µm) at its
  own radius (median), without the pedicle flare, ending 2 µm inside it; the stub already holds the last climb into its
  pedicle, so only the depth knots before that climb are used, less the stub's depth.
- Soma: off the fibre's start along the chain cone's heading (Henle fibres run side by side), 150 µm from the pit plus as far
  as the stub's root lies beyond the cut (one rule for every ghost). Somata here are wider than the inner segments'
  spacing, so in a `near` ring they stack in tiers: one that would overlap a soma placed before it moves down past it,
  keeping at least 2 µm of fibre above the ELM.
- Not copies: each cone's id seeds its wander, swell and cross-sections, and `varied_sizes` draws its sizes inside the
  published ranges: soma 6.3-7 µm long, ellipsoid 18-21 µm, inner segment 2.6-3.0 µm across, outer segment 1.2-1.5 µm
  across the base, ELM to soma 11-19 µm before any tiering. The outer segment's length is the OCT's at its own place.
- Low resolution: 6 sides a tube (the chain cone has 10, more under its relief) and no relief (a ghost draws only its rim), about 2,200 triangles a
  cone (52k over the default's 24 cones). The JSON's cone cells carry
  `modelled` (join, real fibre length, seed, sizes, the numbers the chain's `modelledCone` lists); their `triangles` and
  `volumeUm3` stay the real part's.

## Blender twin of the cell surfaces (none yet)

There is no Blender cell scene yet (the reference covers the whole eye). One would rebuild the bench's tones and surfaces
(packages/eye-bench/README.md "Tones and surfaces") in nodes, at the same cells, periods and contrast; as for the eye, only the
random values differ, and the browser's fade of detail before it aliases is left out (Cycles supersamples).

- Point: Texture Coordinate → Object, the cell file's own µm.
- Tone per piece: Geometry Nodes, Random Value per island (`Mesh Island` → Island Index into the seed: "Random Per Island"),
  three values in [-1, 1] → a node group shifting OKLCH by L ±0.035, C ±15 %, h ±6° (convert through OKLab by its two matrices).
  The drift: a Noise or White Noise texture on the point at an 8 µm scale, the same three shifts. None on the nucleus or nucleolus.
- Nucleolus and dense bodies: two octaves of value noise (White Noise at the lattice corners, as the eye's tissues), cells
  0.3 µm / 18 nm (±30 / ±3 nm) and 50 / 22 nm (±5 / ±2 nm) → Bump.
- Synapse patches: a vertex colour attribute from the sidecar's points (both ends of every contact: 142 on the default chain), 1 on the point and 0 at
  0.5 µm, darkening L by 0.14 and raising C by 40 %.
