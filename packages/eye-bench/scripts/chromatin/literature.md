# Chromatin cube: the sources behind the numbers

Rewritten 2026-11-30 (the earlier note was lost). Rules and constants: `rules.md` beside this file.
Two kinds of entry: **Cited in the code** (a comment or README names it) and **Added in the rewrite, not cited
in the code** (looked up and checked on the web in this rewrite). Nothing here is quoted from a paper.

## Cited in the code

### Davey et al. 2002, the 1KX5 nucleosome

- Davey CA, Sargent DF, Luger K, Maeder AW, Richmond TJ. Solvent mediated interactions in the structure of the nucleosome core particle at 1.9 A resolution. J Mol Biol 319(5):1097-1113 (2002). doi 10.1016/S0022-2836(02)00386-8. PDB 1KX5, doi 10.2210/pdb1kx5/pdb, CC0.
- Cited in: `nucleosomeFrame.py`, `nucleosome.wesl` header, `packages/eye-bench/README.md`.
- Supports: the nucleosome's shape and every number measured on it.
  - 147 bp of DNA on the histone core.
  - The frame, the DNA centreline, where DNA enters and leaves.
  - Collision ellipsoid 6.0 / 3.3 nm (measured 6.06 / 3.4).
  - Wrap fit: radius 4.22 nm, 1.814 turns, pitch 2.39 nm.
- Code agrees: yes; these are measurements on the file, re-run by `nucleosomeFrame.py` and `fitSuperhelix.py`.

### Luger et al. 1997, the first near-atomic nucleosome

- Luger K, Mader AW, Richmond RK, Sargent DF, Richmond TJ. Crystal structure of the nucleosome core particle at 2.8 A resolution. Nature 389:251-260 (1997). doi 10.1038/38444.
- Cited in: `packages/eye-bench/README.md` (the 2.39 nm pitch and "the literature's 1.65 turns for the core's own 147 bp"). Not named in the code.
- Supports: DNA as a left-handed superhelix on the histone octamer, about 1.65 turns, 146 bp in this structure.
- Code agrees: the fitted sweep is 1.814 turns, more than 1.65 because the fit runs over the whole centreline including the ends that bend off the wrap (`nucleosome.wesl` bends the last 8 % at each end). The fit is the code's own measurement; this paper is the cross-check.
- Note: the paper reports 146 bp; 1KX5 (Davey 2002) has 147.

### Ou et al. 2017, ChromEMT

- Ou HD, Phan S, Deerinck TJ, Thor A, Ellisman MH, O'Shea CC. ChromEMT: Visualizing 3D chromatin structure and compaction in interphase and mitotic cells. Science 357(6349):eaag0025 (2017). doi 10.1126/science.aag0025.
- Cited in: `chromatinLod.constants.ts` (rim), `bakeChromatinCube.py` (packing sphere), `packages/eye-bench/README.md`.
- Supports:
  - chromatin as disordered flexible chains of 5 to 24 nm, not a regular 30 nm fibre (the code's "not modelled" choice);
  - chromatin volume concentration (CVC), the fraction of volume that is chromatin, in 120 nm cubes (the code's 74 nm radius packing sphere has the volume of such a cube);
  - 37 to 52 % at the envelope against 12 to 21 % inside, per the code's comment (not re-checked against the paper's tables in this rewrite);
  - "CVC runs 12 to 52 % in interphase" (`bakeChromatinCube.py`).
- Code agrees: `CHROMATIN_INTERIOR_KEEP` 0.5 takes the low end of the edge-to-inside ratio (about 2). Tagged `[V]` in the code. The reach, 0.3 um, is tagged `[A]`, the author's choice.
- Cell type: airway cells (the code's comment), not neurons.

### Cryo-ET of human T cell nuclei, bioRxiv 2025

- bioRxiv doi 10.1101/2025.04.09.647790, cited in `chromatinLod.constants.ts` and `packages/eye-bench/README.md`.
- Supports (per the code): a layer about 50 nm thick, packed with nucleosomes, under the envelope; the wider heterochromatin zone reaching some hundreds of nm. Supports the 0.3 um rim.
- Not verified in this rewrite: the paper's title and authors could not be fetched (rate-limited). Treat the claim as the code's, to re-check.

### Pearson et al. 1984, nucleosome repeat of neurons

- Pearson EC, Bates DL, Prospero TD, Thomas JO. Neuronal nuclei and glial nuclei from mammalian cerebral cortex. Nucleosome repeat lengths, DNA contents and H1 contents. Eur J Biochem 144:353-360 (1984). doi 10.1111/j.1432-1033.1984.tb08471.x.
- Cited in: `growChain.py` ("Pearson 1984; the spread assumed"). The code gives no title; this identification (neuron nuclei, short repeat) was matched in the rewrite from author and year and later papers' citations of it, not from the paper's text.
- Supports: short nucleosome repeats in neurons, about 162 to 168 bp, against about 200 bp in glia. Later papers describe it as the source of a neuronal repeat near 162 bp.
- Code agrees: the 167.5 bp repeat is within that range; with the code's actual linker odds the repeat is 168.5 bp (`rules.md`, Known gaps 1).
- Not checked: the exact repeat the paper reports for retinal ganglion cells (it studies cerebral cortex).

### PDB entries for the machines

- 5FLM (Pol II), 6WG3 (cohesin fragment), 8SSQ (CTCF); all wwPDB, CC0, named in `machineMeshes.py` and `scripts/README.md`.
- Supports: the machines' sizes and shapes only. The rewrite did not look up the papers behind them; none is cited in the code.

## Added in the rewrite, not cited in the code

### Wang 1979, helical repeat of DNA

- Wang JC. Helical repeat of DNA in solution. Proc Natl Acad Sci USA 76(1):200-203 (1979). doi 10.1073/pnas.76.1.200.
- Supports: 10.4 bp per helical turn in solution (against 10.0 in the fibre B-form), +-0.1.
- Code agrees: `growChain.py:HELIX_BP = 10.4`. The code gives no source for it.

## Unsourced

Numbers with no source in the code and none added here.

- Linker lengths and odds, `{8, 18, 28, 38, 48} bp` and `{0.20, 0.45, 0.20, 0.10, 0.05}`: "the spread assumed".
- 0.34 nm per bp and the `+1` in `0.34 x (bp + 1)`.
- Bend variance L / 30 nm and twist variance L / 40 nm; the 50 nm figure for DNA bending in the comment.
- Entry-to-exit phase `phi0 = 0.8 rad` ("found by trial").
- Loop sizes: lognormal, median 800 nucleosomes, sigma 0.35, 400 to 2600; "the literature's 230 kb".
- Loop radius per cube root of size, 14 / 10 / 7, and the sine-to-the-0.7 profile.
- Zone shares 6 / 22 / 72 %, zone weights 0.02 / 0.3 / 1.0, field scales and weights, neighbour pull 0.25, field pull 1.2.
- 72 630 nucleosomes per um^3 ("literature value" in `scripts/README.md`, no reference) and 560 nm^3 per nucleosome.
- 37 Pol II per um^3.
- Cohesin 2 to 3 and CTCF 1 to 2 per loop; their scatter (18 nm) and clearances (15, 11, 14, 14.5 nm).
- Overlap form 3.4 ("about 15 %"), linker clearance 2.2 nm, 0.3 nm collision margin.
- Display values: 30 nm and 74 nm neighbourhoods (74 nm only matches ChromEMT's 120 nm cube by volume), 0.6 full-scale fraction, far aspect cap 0.25.
