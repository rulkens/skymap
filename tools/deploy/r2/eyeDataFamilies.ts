/**
 * The eye bake's rows (tools/eye/buildEyeAssets.ts): fixed logical names under eye/ and eye/env/.
 * Not in `DATA_FAMILIES` yet: the licence ruling it waits on is at its switch point there.
 * `eye/cells/` (HFseg1-derived meshes, no data licence) matches no row on purpose and never
 * will: it stays local for good, whatever the ruling.
 */
import type { DataFamily } from '../@types/DataFamily';

export const EYE_DATA_FAMILIES: readonly DataFamily[] = [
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
      /^(?:iris-polar-relief|sclera-disc|nerve-sheath|retina-material|retina-relief|retina-oct-flow|tissue-map|muscle-detail|fovea-detail)\.png$/,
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
