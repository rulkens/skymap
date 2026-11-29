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
$P -I runCandidate.py candidates/onMidget-276137631.json --mitonet-python $M   # ~20 min cold
$P -I runCandidate.py candidates/<name>.json --only nucleus --redo              # rerun one stage
$P -I runCandidate.py candidates/<name>.json --from mitochondria                # it and all after it
```

A stage finished is marked by `<cache>/done/<stage>.json`, which also holds its sanity numbers
(volumes, counts). Rerunning a stage through the driver clears the marks of every stage that reads
its outputs. A stage script also runs alone (`$P -I stages/deriveNucleus.py candidates/<name>.json`)
but then clears nothing downstream.

**Add a candidate**: copy a file in `candidates/`, put in the cone, bipolar and ganglion cell ids
(a real chain, see below; `fetchCells` refuses anything else), keep or change the rings, run it.
The file's name is the candidate's name and its cache folder's.

```json
{"label": "what it is", "chain": {"cone": "…", "bipolar": "…", "ganglion": "…"},
 "rings": [{"name": "ring1", "distanceUm": [15, 30], "count": [7, 8], "ganglionLod": 0},
           {"name": "ring2", "distanceUm": [45, 70], "count": [12, 16], "ganglionLod": 1}]}
```

## Stages

| Stage          | Script                           | Reads                                    | Writes (in the candidate's cache)                                        |
| -------------- | -------------------------------- | ---------------------------------------- | ------------------------------------------------------------------------ |
| `cells`        | `stages/fetchCells.py`           | candidate                                | `chain.json`, `synapses/*.bin` (+ the chain's lod 0 meshes in the pool)  |
| `rings`        | `stages/pickRings.py`            | tables, pool                             | `rings.json` (+ the ring cells' meshes in the pool)                      |
| `em`           | `stages/fetchEm.py`              | tables                                   | `em/box40.npz` (20 µm cube, 40 nm), `em/stack20.npz` (the cell, 20 nm)   |
| `nucleus`      | `stages/deriveNucleus.py`        | `em/`                                    | `nucleus/nuclearEnvelope.ply`, `nucleus/nucleolus.ply`, `nucleus/mask80.npz` |
| `mitoNet`      | `stages/segmentMitochondria.py`  | `em/stack20.npz`, `_models/`             | `mitochondria/labels20.npz` (every mitochondrion in the stack)           |
| `mitochondria` | `stages/deriveMitochondria.py`   | `em/`, `nucleus/`, `mitochondria/`       | `mitochondria/mitochondria.ply`, `mitochondria/labels20Cell.npz`         |
| `denseBodies`  | `stages/deriveDenseBodies.py`    | `em/`, `nucleus/`, `mitochondria/`       | `denseBodies/denseBodies.ply`                                            |

Every PLY is binary, float32, µm in the volume frame. The bake stages (cleanup, chain, neighbours,
camera pivot, sidecars and constants) are not here yet: they are the bench's `../bake*.py` and
`../searchGanglionPivot.py`, run by hand on today's chain (`../README.md`).

## Cache layout (`data/raw/eye/cells/`, git-ignored)

```
hfseg1-tables/          cells.parquet, the synapse graph's edges (shared)
meshes/                 hfseg1_<type>_<id>_lod<N>.ply, every cell any candidate used (shared)
_models/MitoNet_v1.pth  third-party weights (shared)
<candidate>/            chain.json, rings.json, synapses/, em/, nucleus/, mitochondria/, denseBodies/, done/
hfseg1-*/               the first bakes' hand-run downloads; the pool adopts their meshes by hard link
```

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
- **EM cube** (`stages/fetchEm.py`): 20 µm round the table's soma point, fetched again centred on the
  nucleus when an x or z face of it cuts the soma (candidate A's table point sits 3.9 µm off its
  nucleus, so the first cube's low-z face ran through ~23 µm² of soma).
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
- **Dense bodies**: the darkest 0.5 % of the cytoplasm against its surroundings, away from membrane,
  nucleus and mitochondria, in compact pieces 0.3-0.8 µm across.

## Sources

- HFseg1: Y. J. Kim et al., HFseg1 (20250805), Human Foveal Retina, NeuroMaps
  (`neuromaps.app/projects/human_fovea_hfseg1`). Segmentation `gs://dacey-human-retina-001-segmentation/seg-export-250805`,
  image `gs://dacey-human-retina-001-alignment/img/v1`, tables and synapses on the NeuroMaps bucket
  (`lib/hfseg1.py`). Anonymous reads; no data licence stated.
- MitoNet v1: R. Conrad and K. Narayan, "Instance segmentation of mitochondria in electron microscopy
  images with a generalist deep learning model trained on a diverse dataset", Cell Systems 14 (2023);
  weights from Zenodo record 6861565 (`MitoNet_v1.pth`, CC BY 4.0), run with empanada 0.1.7
  (BSD-3-Clause). Credit both wherever a mitochondrion it found is shown.
