/**
 * Every tracked `public/data/` artefact, one row per family — an allow-list,
 * since `public/data/` also holds pre-tier DisPerSE inputs (`glade.bin`,
 * `sdss.bin`, `filaments-sdss.bin`) and whatever Vite drops there in dev.
 *
 * `gzipOnWire` was measured with `gzip -6` on the real artefacts: catalogs and
 * JSON sidecars shrink 11-84% (glade-large 102→55 MB, sdss-medium 9.8→8.3 MB,
 * pgc_aliases.json 1.7→0.4 MB), raw-float32 `.mesh` bodies 45-68% (all eight
 * 29.6→16.8 MB). A `false` row is already packed, or small and unmeasured.
 */
import type { DataFamily } from '../@types/DataFamily';
import { OCTREE_CATALOGS } from './octreeCatalogs';
import { octreeDataFamilies } from './octreeDataFamilies';

export const DATA_FAMILIES: readonly DataFamily[] = [
  {
    label: 'galaxy-catalog',
    dir: null,
    // The three DESI DR1 patches are fixed regions, not tiered downsamples,
    // so they carry no tier suffix — see DESI_PATCHES in tools/catalog/.
    fileName:
      /^(?:(sdss|glade|milliquas)-(small|medium|large)\.bin|2mrs\.bin|famous\.bin|desi-(deep|wedge|sgw)\.bin)$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    label: 'star-catalog-v1',
    dir: null,
    fileName: /^stars-(small|medium|large)\.bin$/,
    transport: 'wrangler',
    // Already gzip-packed: measured ~99% of raw.
    gzipOnWire: false,
  },
  ...OCTREE_CATALOGS.flatMap(octreeDataFamilies),
  {
    label: 'scalar-field',
    dir: null,
    fileName: /^(?:edenhofer-dust-(small|medium|large)\.scfd|mcpm-workbench\.scfd)$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    // tools/volumes/buildVolumePyramid.ts; matched by folder, so the name carries no field id.
    label: 'volume-pyramid',
    dir: 'volume-pyramid/v1',
    fileName: /^[a-z0-9-]+\.(?:json|(?:astc6|bc4|r8)\.(?:L[1-3]\.bin|L0\.idx))$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    // tools/volumes/buildVolumeBricks.ts; the L0 index rides the row above.
    label: 'volume-bricks',
    dir: 'volume-pyramid/v1',
    fileName: /^[a-z0-9-]+\.(?:astc6|bc4|r8)\.L0\.p\d+\.pack$/,
    transport: 'wrangler',
    // Range-read: Content-Encoding would break the byte offsets, and each brick is already a gzip member.
    gzipOnWire: false,
  },
  {
    label: 'flowfield',
    dir: null,
    fileName: /^flowfield\.scfd$/,
    transport: 'wrangler',
    // Dense packed floats: measured ~90% of raw.
    gzipOnWire: false,
  },
  {
    label: 'filament',
    dir: null,
    // `-small` is a higher DisPerSE persistence cut, ~half the size; the mobile default.
    fileName: /^(?:filaments\.bin|filaments-small\.bin)$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    label: 'structure-catalog',
    dir: null,
    fileName: /^(?:structures\.ccat|structures_meta\.json)$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    label: 'local-bubble',
    dir: null,
    fileName: /^local-bubble\.shell$/,
    transport: 'wrangler',
    // Unmeasured; a few KB, not worth a measurement.
    gzipOnWire: false,
  },
  {
    label: 'stellar-streams',
    dir: null,
    fileName: /^(?:stellar-streams\.bin|stellar_streams_meta\.json)$/,
    transport: 'wrangler',
    // Measured (gzip, 2026-11-07): bin 5.1 → 3.7 MB, meta 107 → 22 KB.
    gzipOnWire: true,
  },
  {
    // MPCORB + SBDB bake (tools/asteroids/buildAsteroids.ts); the header text carries MPC's terms.
    label: 'asteroids',
    dir: null,
    fileName: /^(?:asteroids\.astb|asteroid-(?:names|diameters)\.bin|mpcorb-header\.txt)$/,
    transport: 'wrangler',
    // Measured (gzip -6): astb 20.6 → 17.4 MB, names 444 → 212 KB (2026-11-12); diameters 1.6 MB → 754 KB (2026-11-16).
    gzipOnWire: true,
  },
  {
    // One Horizons track per sampled body (tools/bodies/buildSampledTracks.ts).
    label: 'sampled-tracks',
    dir: null,
    fileName: /^sampledTrack\.[^.]+\.bin$/,
    transport: 'wrangler',
    // Unmeasured.
    gzipOnWire: false,
  },
  {
    label: 'sidecar-json',
    dir: null,
    fileName:
      /^(?:famous_galaxies_meta\.json|famous_stars_meta\.json|constellations\.json|pgc_aliases\.json)$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  // Mesh bake outputs (tools/meshes/buildMeshes.ts) sit flat under meshes/,
  // one .mesh plus fixed-role WebPs per key (`contact` only for seated keys);
  // the dir keeps a same-named stray webp elsewhere from matching.
  {
    label: 'mesh-body',
    dir: 'meshes',
    fileName: /^[a-z0-9-]+\.mesh$/,
    transport: 'wrangler',
    gzipOnWire: true,
  },
  {
    label: 'mesh-texture',
    dir: 'meshes',
    fileName: /^[a-z0-9-]+_(?:albedo|mr|normal|contact)\.webp$/,
    transport: 'wrangler',
    gzipOnWire: false,
  },
  // The eye's bake (tools/eye/buildEyeAssets.ts): fixed logical names under eye/ and eye/env/.
  {
    label: 'eye-model',
    dir: 'eye',
    fileName: /^whole-eye\.glb$/,
    transport: 'wrangler',
    // Measured (gzip -6, 2026-11-28): 5.3 → 2.8 MB.
    gzipOnWire: true,
  },
  {
    label: 'eye-map',
    dir: 'eye',
    fileName:
      /^(?:iris-polar-relief|sclera-disc|nerve-sheath|retina-material|retina-relief|retina-oct-flow|tissue-map)\.png$/,
    transport: 'wrangler',
    // PNG: already deflated.
    gzipOnWire: false,
  },
  {
    // The retina maps' decode constants, written beside them.
    label: 'eye-map-sidecar',
    dir: 'eye',
    fileName: /^(?:retina-material|retina-oct|nerve-sheath)\.json$/,
    transport: 'wrangler',
    // A few kB at most.
    gzipOnWire: false,
  },
  {
    // The retina's OCT (bakeRetinaOct.ts): uint16 boundary depths, and three mips of the volume per format.
    label: 'eye-oct',
    dir: 'eye',
    fileName: /^retina-oct(?:-layers\.r16|\.(?:astc6|bc4|r8)\.L[0-2]\.bin)$/,
    transport: 'wrangler',
    // Measured (gzip -6, 2026-11-28): layers 1.11 → 0.54 MB; L0 astc6 6.4 → 5.0, bc4 7.2 → 4.9, r8 14.4 → 4.0 MB.
    gzipOnWire: true,
  },
  {
    // `.cube.f16` is a float16 mip chain per environment; `.json` is each sidecar and the `environments` index.
    label: 'eye-environment',
    dir: 'eye/env',
    fileName: /^[a-z0-9_-]+\.(?:cube\.f16|json|preview\.png)$/,
    transport: 'wrangler',
    // Measured (gzip -6, 2026-11-28): cube 4.19 → 2.6 MB; the small preview PNGs gain nothing and lose nothing.
    gzipOnWire: true,
  },
];
