# OCTA-500 (raw, as downloaded)

Drop the OCTA-500 files here unchanged: archives or extracted folders, either is fine.

- Wanted most: the 3 mm fovea-centred subset (`OCTA_3M`): OCT volumes, layer labels
  (`GT_Layers`), and the text/label table that marks healthy eyes.
- Also useful: `OCTA_6M` (wider field), OCTA volumes and projection maps (vessel plexuses).
- Licence: CC BY 4.0 as stated by the authors (Li et al.); archive password by email from them.
  The archive itself has no licence text. Cite: Li M. et al., OCTA-500, IEEE DataPort / IEEE
  Trans. Med. Imaging 2020 [M].

Everything under `data/raw/` is git-ignored and is deleted when this worktree is removed:
keep your own copy.

## The 3 mm subset: data notes

Written 2026-11-28 during the eye-layer data survey. [V] = checked in the data, [M] = from memory / device convention.

- `OCTA_3mm/OCT/<id>/<n>.bmp` and `OCTA_3mm/OCTA/<id>/<n>.bmp`: n = 1..304, one B-scan each, 8-bit grayscale
  BMP, 304 wide x 640 tall (width = A-scan index, height = depth). Stack as `vol[bscan, depth, ascan]`. [V]
- Scale: 3 mm x 3 mm lateral over 304 x 304 = 9.87 um/px; 2 mm depth over 640 rows = 3.125 um/row [M: paper's
  "3x3x2 mm"; the foveal thickness numbers below match the literature, which supports it].
- The OCT is log-intensity-like: vitreous background about 68 +- 7 (not 0), retina mean about 134, max about 240.
- `Label/GT_Layers/<id>.mat` (scipy loads it): `Layer`, uint16, shape (6, 304, 304) = [surface, bscan, ascan],
  value = depth row (multiply by 3.125 um). Rows increase with depth. [V]
  Surface order, ILM to BM, never crossing:
  0 ILM [V]; 1 about IPL|INL [inferred from appearance]; 2 "OPL" (the authors' slab edge: `ILM_OPL` projection =
  mean over [0,2), `OPL_BM` = [2,5), corr 0.995) [V], by appearance the OPL|ONL boundary; 3 about ONL|IS (ELM/EZ)
  [inferred]; 4 about OS|RPE [inferred]; 5 "BM" (RPE|BM) [V via the OPL_BM slab].
- `Label/GT_FAZ`, `GT_Artery`, `GT_Vein`, `GT_Capillary`, `GT_LargeVessel`: 304x304 uint8 bmp, values 0/255.
  `GT_CAVF`: 304x304, values 0..4. `GT_FAZ3D`: matlab v7.3 (HDF5; needs h5py; unread).
- `Projection Maps/{OCT,OCTA}({FULL,ILM_OPL,OPL_BM})/<id>.bmp`: 304x304, only ids 10301..10500, 200 each.
- **Landmine: the en-face bmps and the GT masks are TRANSPOSED relative to the layer array**: image[row, col] =
  [ascan, bscan] [V: slab correlation 0.995 only with a transpose; FAZ centre matches the pit only when
  transposed]. Transpose them to get [bscan, ascan] (x = A-scan axis).
- `Text labels.xlsx`: columns ID, Sex, OS/OD, Age, Disease. 200 rows (10301..10500): 160 NORMAL (81 OD, 79 OS),
  DR 29, AMD 6, CNV 5. Ages 7..74 (normal mean 30), 101 M / 99 F.
- Orientation [V, statistic over 81 OD + 79 OS normals]: total thickness at 0.6-1.3 mm is larger on the nasal
  side; OD: higher A-scan index is thicker, OS: lower A-scan index. So the A-scan axis is nasal-temporal; for OD
  right (high index) = nasal, left = temporal. Superior-inferior (B-scan index) is NOT verified; low index is
  thicker by 2-3 um in both eyes (weak hint: low index = superior), the device convention is top = superior [M].

### Selected subjects (NORMAL, OD, adult; ranked from the layer files, then eyeballed)

- Primary: **10334**, F, 31 y, OD. Pit 0.03 mm from scan centre, BM tilt 0.43 deg, cleanest layering.
- Runner-up: **10466**, F, 19 y, OD. Closest to the literature means (thickest ring 340 um, depth 118 um).
- Also extracted (candidates): 10356, 10440, 10351, 10469. Rejected 10356: vertical shadow stripe in the B-scans.

### Extraction

The archives are encrypted zips; the password comes by email from the authors and is never written
into the repository. `bsdtar` (libarchive) reads them and extracts only the members named, scanning
the whole zip each call (about 5 s). `Label.zip` whole into `extracted/`; from part 3 the
`Projection Maps` and `Text labels.xlsx` into `extracted/part3/`; then per subject `OCTA_3mm/OCT/<id>/*` (ids 10301-10400 in
part 1, 10401-10500 in part 2) and `OCTA_3mm/OCTA/<id>/*` (part 3) into `extracted/vol/`. Read the
results with `python3 -I`.
