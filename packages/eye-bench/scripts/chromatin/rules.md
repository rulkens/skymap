# Chromatin cube: the rules the generator follows

Rewritten 2026-11-30 from the code (the earlier note was lost). It states what the code does, not what it
meant to do. Where a comment and the code disagree, see "Known gaps". Sources: `literature.md` beside this file.

Terms, once:

- **Nucleosome**: the repeating unit of chromatin. DNA wound about 1.7 times round a protein spool.
- **Histone core** (octamer): the eight-protein spool the DNA winds on.
- **Linker DNA**: the free DNA between two nucleosomes.
- **Chromatin fibre**: a chain of nucleosomes joined by linker DNA.
- **Heterochromatin / euchromatin**: tightly packed, mostly silent chromatin / loosely packed, mostly active chromatin.
- **Nucleolus**: the dense body in the nucleus where ribosomes are made. Chromatin sits around it, not in it.
- **Nuclear envelope**: the double membrane round the nucleus.

Units: nm, bp (base pairs), rad. File paths are under `packages/eye-bench/scripts/` unless they start with `src/`.

## What the generator is

- Grows chains in a plain cube, **1600 nm** side, **230 000 nucleosomes**, seed 1 (`chromatin/growChain.py:main` defaults).
- Crops the central **1000 nm** (`chromatin/cropCube.py`, margin 300 nm) so chains run through the cube faces.
- Places cohesin, CTCF and Pol II (`chromatin/sceneData.py`).
- Bakes it as format v3 (`bakeChromatinCube.py`). Each nucleosome stores the previous nucleosome's item slot (17 bits) and the linker length in bp (from bit 24).
- The browser tiles the 1 µm cube over the nucleus. The generator knows nothing about a nucleus: no envelope, no nucleolus.

## Nucleosome geometry

- Reference structure is PDB 1KX5, read by `chromatin/nucleosomeFrame.py:main`.
  - Frame origin: centroid of the DNA centreline. z: superhelix axis (least principal axis). x: the dyad (middle base pair).
  - Why: one frame shared by the generator, the bake and the shader, so joints meet exactly.
- DNA wrapped on the core: **147 bp** (`nucleosomeFrame.py`, all of 1KX5's centreline).
  - Why: 1KX5 is the 147 bp particle.
- Collision ellipsoid half-diameter / half-thickness: **6.0 / 3.3 nm** (`growChain.py:A_RAD, C_AX`; `machineMeshes.py:FAR_A_C_NM`).
  - Why: measured 6.06 / 3.4 nm on 1KX5, rounded.
- Allowed overlap of two nucleosomes: ellipsoid form **3.4** (`growChain.py:OVERLAP_FORM`; 1 is touching ellipsoid surfaces, so form 4 is touching).
  - Why: nucleosomes pack face to face with some interdigitation, so about 15 % overlap is allowed.
- Wrap helix (the shader's drawing, fitted by `chromatin/fitSuperhelix.py`, copied by hand to `src/services/gpu/shaders/retinalCells/chromatin/nucleosome.wesl:HELIX_*`):
  - radius **4.22 nm** (`HELIX_RADIUS_NM`), sweep **1.814 turns** clockwise from **-0.579 rad** (`HELIX_TURNS`, `HELIX_START_RAD`), pitch **2.39 nm** per turn (`HELIX_PITCH_NM`), z limited to **+-1.65 nm** (`HELIX_END_Z_NM`).
  - Why: a fit to 1KX5's own centreline, so the drawn DNA lies on the measured one.
- DNA tube radius **1.0 nm** (`nucleosome.wesl:DNA_RADIUS_NM`); linker clearance **2.2 nm** (`growChain.py:LINKER_CLEAR_NM`, "DNA's 2 nm plus a margin").
- Histone core drawn as a rounded disc, radius up to **3.4 nm**, half height **2.8 nm** (`nucleosome.wesl:CORE_PROFILE`).
- Where DNA enters and leaves: points and tangents in the nucleosome frame (`nucleosomeFrame.py`; tangent over **8 bp**, `TANGENT_BP`, past the fraying of the ends). Stored in the file (`bakeChromatinCube.py`: `ent_p`, `ent_t`, `ex_p`, `ex_t`).
  - Why: the next nucleosome docks on the previous one's exit, so geometry decides the turn between neighbours (about the 1KX5 entry/exit angle, printed by `nucleosomeFrame.py`).

## Linker DNA

- Length: drawn from **{8, 18, 28, 38, 48} bp** with odds **{0.20, 0.45, 0.20, 0.10, 0.05}** (`growChain.py:LINKER_BP, LINKER_ODDS`). Mean works out to **21.5 bp** (see Known gaps).
  - Why: a nucleosome repeat of about 167 bp (147 + linker), the short repeat of neurons. The spread is assumed.
  - Steps of 10 bp, near one helical repeat, so the twist between neighbours takes a few preferred values.
- Length in nm: **0.34 x (bp + 1)** (`growChain.py:grow_arm`, `Lnm`; `bakeChromatinCube.py:NM_PER_BP`). B-DNA rises 0.34 nm per bp.
- Curve: a cubic Hermite spline from the previous exit to the next entry, both tangents of length `Lnm` (`growChain.py:hermite`; the bake and the shader rebuild the same curve).
  - Why: the file stores only the previous nucleosome and the bp, so the curve must be a function of the two poses.
- Bend: the new direction scatters around straight with variance L / **30 nm** (`grow_arm`, `sb = sqrt(Lnm / 30)`).
  - Why: stiffer than that dead-ends the chain; DNA's own bending stiffness is longer, about 50 nm, softened for the nucleosome's give.
- Twist between neighbours: **phi0 + 2 pi bp / 10.4**, plus noise of variance L / **40 nm** (`grow_arm`; `HELIX_BP = 10.4`; `phi0` default **0.8 rad**, `--phase`).
  - Why: 10.4 bp per helical turn of DNA in solution sets how far the next nucleosome rolls round the fibre axis. `phi0` is the entry-to-exit offset "found by trial", not measured.
- A linker is rejected if its points (all but the first two and last two) come within 2.2 nm of another linker, or inside another nucleosome's ellipsoid grown by 0.3 nm (`growChain.py:check_linker`).

## Growing the fibre path

- Seed: a random nucleosome at a random place, at a random orientation (`growChain.py:main`, `random_rotation`). Seeds are drawn in proportion to the zone weight (below). Stops at the target or after 500 failed seeds.
- Two arms from the seed, one out of the exit, one out of the entry (`grow_arm` twice, second with the frame flipped).
- Each step: up to **12** collision-free candidates, from up to **200** tries (`grow_arm`). Each candidate is a linker and a nucleosome docked on its end. One is picked at random, weighted (below).
- Nucleosome fit test (`check_nuc`): no ellipsoid overlap past form 3.4 with a neighbour within 24 nm, none with a linker point within 10 nm.
- Weight of a candidate = zone weight x exp(**0.25** x neighbours within 14 nm, at most 8 counted) x exp(**1.2** x zone field) (`EPS`, `--beta`).
  - Why: chromatin attracts chromatin. Weak pull, so strands run alongside without forming sheets.
- Stem and loop, alternating (`grow_arm`):
  - stem: **3 to 11** nucleosomes the first time, **3 to 14** after; keeps a heading and prefers steps along it (weight exp(3 sd.sdir), a new random heading after each loop).
  - loop: size lognormal, median **800** nucleosomes, sigma **0.35**, clipped to **400..2600** (about 67 to 435 kb at 167 bp a repeat).
  - Why of the median 800: about 133 kb; the literature's larger loops would not fit whole in the cube.
  - Loop shape: distance from the loop's base follows `rmax x sin(pi k / N)^0.7` with `rmax = cfac x N^(1/3)`, cfac **14 / 10 / 7** by sparse / loose / packed zone (`CFAC`). Weighted by a Gaussian of width 30 nm (8 nm in the last 30 %), the last 12 steps aim at 8 nm from the base.
  - Why cube root: a compact random-walk-like globule has size growing as N^(1/3).
  - The loop is not closed by a protein: it only returns to near its base.
- Budget: `cap = 2500 x (side/1000)^1.5 + 200` steps an arm (5260 at 1600 nm). Over budget, the arm heads for the nearest face (`exit_mode`).
- Leaving: an arm ends when a candidate falls outside the box (return 0), with the arm stuck (1) or out of memory (2).
- Stuck: pops **2 to 9** nucleosomes of the current phase and tries again, up to **400** times (`grow_arm`).
- Box edge: chains run out through the faces of the 1600 nm box; the 300 nm margin cropped away keeps the central cube's faces as dense as its middle (`cropCube.py`). A linker survives the crop only if both its nucleosomes are inside; a loop only if both its bases are.

## Keeping out of the nucleolus, inside the envelope

- **The generator does not do this.** It grows in an empty cube.
- Done afterwards in the browser, per item:
  - `src/layers/retinalCells/chromatin/utils/buildNucleusMask.ts:buildNucleusMask`: a 0.1 µm voxel mask (`CHROMATIN_MASK_VOXEL_UM`), 1 inside the envelope mesh, 0 inside the nucleolus mesh.
  - `src/services/gpu/shaders/retinalCells/chromatin/vertex.wesl` (`MASK_KEEP` 0.5): an item whose centre has a mask value below 0.5 is dropped whole.
- So chains are cut at the envelope and the nucleolus; they are not routed round them. Seams between tiles are not continuous chains.

## Density: heterochromatin and euchromatin

- In the generator, three packing zones on a 20 nm grid (`growChain.py:make_zones`): a smooth random field (Gaussian scales 40, 100, 200 nm, weights 1, 1, 0.6) cut by quantiles into **packed 6 %**, **loose 22 %**, **sparse 72 %** of the volume.
  - Weights for the step: **0.02 / 0.3 / 1.0** (sparse / loose / packed) (`ZONE_W`). Seeds use the same weights.
  - Why: dense domains and open space side by side, as in ChromEMT, with random places, not tied to the envelope.
- Near the envelope and the nucleolus, in the browser, far off only (`src/layers/retinalCells/chromatin/utils/buildRimKeep.ts`):
  - all items kept at the surface, easing to **0.5** of them (`CHROMATIN_INTERIOR_KEEP`) **0.3 µm** in (`CHROMATIN_RIM_UM`).
  - Applies past 1 µm from the camera (`CHROMATIN_FULL_DETAIL_NM`); near, the full cube shows.
  - Why: heterochromatin sits against the lamina and round the nucleolus. Ratio 2 is the low end of the measured edge-to-interior ratio, for a large pale neuron nucleus.
- Packing numbers in the file (`bakeChromatinCube.py`): volume fraction within **30 nm** (`NEAR_NM`) and **74 nm** (`PACKING_NM`) of each item, at **560 nm^3** a nucleosome (`NUCLEOSOME_NM3`), scaled over 0 to **0.6** (`FRACTION_FULL`). Used for shading only.

## Machines (cohesin, CTCF, Pol II)

- Shapes: Gaussian-density surfaces of the heavy protein atoms of PDB 6WG3 (cohesin fragment), 8SSQ (CTCF), 5FLM (Pol II), cut at 0.20 to 0.25 of peak density (`machineMeshes.py:MACHINES`).
- Cohesin **2-3** and CTCF **1-2** per closed loop, about the midpoint of its two bases, scattered 18 nm, clear of every nucleosome centre by **15 nm** (cohesin) or **11 nm** (CTCF), **14 nm** from the same kind (`sceneData.py:CLEAR_NM, SAME_KIND_NM`).
  - Why: loop extrusion, where cohesin and CTCF sit at loop bases. The counts are chosen.
- Pol II: **37 per um^3**, **14 nm** from the middle of a random linker, **14.5 nm** clear of nucleosome centres, 15 nm from the cube faces (`sceneData.py:POL_*`). Not engaged on the DNA.

## Tiling and periodicity

- Tile period: the cube side, **1 um** (`CHROMATIN_TILE_UM`).
- Each tile takes one of the **24 proper rotations** of the cube, chosen by a hash of its corner, never a mirror (`src/layers/retinalCells/chromatin/utils/properCubeRotations.ts`).
  - Why: a mirror would turn the DNA's left-handed wrap the wrong way.
- The cube does not join across its faces. Only the statistics carry over.
- Items sit in Morton order, 64 a chunk, each chunk shuffled with seed **20261129**, so any prefix of a chunk is a fair sample for thinning (`bakeChromatinCube.py`).
- Dropped by the bake: nucleosomes with no linker (1 164 at the crop's faces), and **15** second linkers of seeds that grew two arms. A linker the poses rebuild worse than **0.05 nm** is called a branch and dropped (`BRANCH_OFF_NM`).

## Determinism

- Seeded through numpy (`default_rng(seed)`) and numba (`seed_numba`); `sceneData.py` seed 7; bake seed 20261129. Same machine and versions, same bytes (README: numpy 2.5, numba 0.68, scipy 1.18, scikit-image 0.26).

## Deliberately not modelled

- The 30 nm fibre, regular zigzag or solenoid. ChromEMT-like disordered chains instead.
- Linker histone (H1), histone tails, histone modifications.
- DNA sequence and nucleosome positioning; every nucleosome is the same 1KX5 particle.
- Nucleosome breathing, unwrapping, sliding, or sub-nucleosomes.
- TADs, A/B compartments, chromosome territories, lamina-associated domains as such.
- Cohesin as a ring (only a fragment's surface), loop extrusion as a process, Pol II on the DNA, transcription factories.
- Nucleolus-associated and lamina-associated chromatin as a different structure: only the thinning of far items.
- Strands thicker than a single nucleosome chain (no 12 to 24 nm thick strands); the dense end is too even and too sparse.
- Nuclear pores, the lamina, any other nuclear body.
- Chromosome identity: no chain is a particular chromosome; no centromeres or telomeres.

## Known gaps

Where the code and a comment or note disagree. Neither is picked.

1. **Linker mean.** `growChain.py` says "mean 20.5 bp, a 167.5 bp repeat". The listed lengths and odds give **21.5 bp**, so 147 + 21.5 = **168.5 bp**; 167.5 holds for 146 bp of wrapped DNA.
2. **Stem length.** The docstring says "a stem of 3-14 nucleosomes". The first stem is `randint(3, 12)`, 3 to 11; later stems are `randint(3, 15)`, 3 to 14.
3. **Loop size note.** Comment: median 800 nucleosomes "~133 kb". With a 168.5 bp repeat it is about 135 kb. The "literature's 230 kb" has no source.
4. **Nucleosome count.** `scripts/README.md` calls 72 630 nucleosomes a um^3 a "literature value" with no source. The generator has no input for it: it grows 230 000 in a 1.6 um box (56 000 a um^3 on average); the crop and drop leave what the bake prints. At 560 nm^3 each, 72 630 is 4 % of the volume, under the 12 to 21 % ChromEMT interior figure the rim comment quotes.
5. **Nucleosome size.** Three sizes in code: 6.0 / 3.3 nm collision ellipsoid, 12 x 6.6 nm far ellipsoid (the same numbers doubled), `bakeChromatinCube.py` "an 11 x 5.7 nm disc" for the 560 nm^3. Core profile in the shader is 3.4 nm radius, 5.6 nm tall. All are rounded from one 1KX5 measurement, but they do not agree to the digit.
6. **Twist source.** `phi0 = 0.8 rad` is "found by trial". The code gives no physical basis.
7. **`bakeChromatinCube.py` points at `literature.md section 2`**, which did not exist after the loss. The new `literature.md` has no numbered sections; the comment should point at the nucleosome-size entry.
8. **Format version.** `packages/eye-bench/README.md` says `CHROMATIN_CUBE_VERSION` 2, 12 words an item. The code is **3**, **10** words (`chromatinCube.constants.ts`, `bakeChromatinCube.py`). It also says the mesh draws within 150 nm; `CHROMATIN_MESH_FAR_NM` is **300**. It names `fit_superhelix.py`; the file is `fitSuperhelix.py`.
9. **Scope of the envelope and nucleolus rule.** Package README says items "keep to" the envelope and out of the nucleolus; the shader drops an item by its centre only, so a linker or wrap can cross the surface by up to a nucleosome's reach (6.7 nm).
10. **Loop closure.** Loops are called "closed" in comments (`sceneData.py`); the loop only steers its end to about 8 nm from its base. No real linkage.
11. **Hand-copied constants.** The `HELIX_*` numbers in `nucleosome.wesl` are copied by hand from `fitSuperhelix.py`'s output; nothing checks them against a re-run.
12. **Persistence lengths.** Bend 30 nm and twist 40 nm are not DNA's accepted values (about 50 nm bend); the comment calls the bend a deliberate softening, the twist number has no comment.
