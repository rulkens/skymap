/**
 * The aurora Layer: volume-rendered auroral curtains around Earth after Lawlor & Genetti 2011,
 * marched at 1/3 resolution into its own `aurora` target and added to HDR by an upsample. NOAA's
 * OVATION forecast (one baked snapshot, 2026-12-04 18:48 UTC) says where curtains may sit and how
 * active they are; their shapes and motion are generated, an illustration and not an observation.
 * Its one asset is the band pattern, simulated on the GPU when the camera nears Earth; nothing
 * accumulates, and a frame depends on the scene clock alone.
 */

import { defineLayer } from '../../services/engine/layer/defineLayer';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import type { AuroraFacts } from './@types/AuroraFacts';
import { auroraLayerSettings } from './state/slices';
import { auroraVisibility } from './visibility';
import { create } from './create';
import { destroy } from './destroy';
import { auroraAssetRows } from './band/load/auroraAssetRows';
import { auroraPass } from './curtains/passes/auroraPass';
import { auroraUpsamplePass } from './curtains/passes/auroraUpsamplePass';
import { bandPreviewPass } from './band/passes/bandPreviewPass';
import AuroraDebugSectionContainer from './curtains/ui/AuroraDebugSectionContainer';

export const auroraLayer = defineLayer({
  name: 'aurora',
  settings: auroraLayerSettings,
  facts: { bandBaking: false, bandBakeMs: null } as AuroraFacts,
  visibility: auroraVisibility,
  targets: [
    {
      id: 'aurora',
      format: HDR_TARGET_FORMAT,
      depth: null,
      // The march is jittered, so the 4-tap upsample trades a little curtain sharpness for no banding.
      scale: 3,
      clearValue: { r: 0, g: 0, b: 0, a: 0 },
    },
  ],
  create,
  destroy,
  assets: auroraAssetRows,
  passes: (runtime) => [auroraPass(runtime), auroraUpsamplePass(runtime), bandPreviewPass(runtime)],
  ui: [
    { slot: 'labelsAndGuides', content: { toggle: 'aurora', label: 'Aurora' } },
    { slot: 'debug', content: AuroraDebugSectionContainer },
  ],
});
