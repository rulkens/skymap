# Eye inputs

Git-ignored files for the photoreal eye Layer and its bench, all produced by hand-run
scripts (no fetchers). `npm run build-eye` ([`tools/eye/buildEyeAssets.ts`](../../../tools/eye/buildEyeAssets.ts))
turns them into `public/data/eye/`; the registry rows are `eye.*` in
[`rawDataRegistry.ts`](../../../tools/utils/io/rawDataRegistry.ts).

- `rloct/whole-eye-de98-shell.glb`: whole-eye model, written beside `rloct/whole-eye-de98.blend` by `packages/eye-bench/scripts/blender/whole_eye.py`. 1 unit = 1 mm. (`rloct/whole-eye-de98.glb` is the earlier two-node export; nothing reads it.)
- `iris/polar_relief.png`: iris polar strip, RGB colour + alpha relief. `packages/eye-bench/scripts/deriveIrisRelief.py`.
- `sclera/sclera_disc.png`: sclera albedo + alpha vessel relief, grown from a fixed seed by `packages/eye-bench/scripts/growScleraVessels.py`. The two photographs beside it (`Beccas_Oga.JPG`, `Right_upper_lacrimal_punctum.jpg`) are look references; the script reads no pixel of them.
- `sclera/nerve_sheath.png` + `.json`: the optic nerve's dural sheath, same encoding, and its chart. Same script, from
  `rloct/whole-eye-de98-nerve.json` (written by every `whole_eye.py` build).
- `retina/retina_disc.png` + `.json`: fundus colour + alpha vessel mask, from HRF image `03_h` (CC BY 4.0, [`retina/src/hrf/README.md`](retina/src/hrf/README.md)) by `packages/eye-bench/scripts/buildRetinaMap.py`. The same run writes `retina/retina_material.png` (albedo + vessel optical depth) and `retina/retina_relief.png` (oxygenation, normal, height, relief from OCTA-500, CC BY 4.0 as its authors state), which the build ships with the `.json`'s `material` block.
- `octa500/derived/`: OCTA-500 subject 10334's OCT, flattened to Bruch's membrane and denoised (`oct-10334-flat.npy`), its six layer boundaries (`oct-10334-layers.npy`) and geometry (`oct-10334.json`), by `packages/eye-bench/scripts/buildRetinaOct.py` from `octa500/extracted/` (password-gated download, CC BY 4.0 as its authors state; layout and the en-face transpose landmine in [`octa500/README.md`](octa500/README.md)).
- `muscle/muscle_detail.png`: the extraocular muscles' tiling fine-detail map (fibre and wrinkle slopes, crease occlusion, glint mask), generated from a fixed seed with no input by `packages/eye-bench/scripts/buildMuscleDetail.py`.
- `env/`: `environments.json` + per-environment `<id>.cube.f16`, `<id>.json`, `<id>.preview.png`, baked from `env/src/<id>/<id>_2k.hdr` (Poly Haven, CC0, https://polyhaven.com/hdris) by `packages/eye-bench/scripts/bakeEnvironments.py`.
- `chromatin/`: the chromatin cube generator's inputs and outputs: `pdb/` holds four wwPDB entries (CC0, fetched from https://files.rcsb.org/download/<ID>.cif, checksums in the committed `pdb/pdb.sha256`), and `nuc_frame.npz`, `meshes.npz`, `chain_big.npz`, `chain_full.npz`, `scene_data.npz` are written by `packages/eye-bench/scripts/chromatin/` (order and commands in [the scripts README](../../../packages/eye-bench/scripts/README.md), "Chromatin cube"). Not through `build-eye`: `bakeChromatinCube.py` writes `public/data/eye/cells/chromatin-cube.bin` itself.
