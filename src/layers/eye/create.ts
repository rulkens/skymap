/** create — the Layer's glint renderer, the eye's slot, and the sink the stand-in mesh commits to. */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { EyeRuntime } from './@types/EyeRuntime';
import { FOREGROUND_DEPTH_FORMAT, HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/bodyGlintRenderer';
import { NEAR0, SLAB_REVERSED_Z } from '../../services/engine/frame/slabs';
import { createEyeSlot } from './globe/load/createEyeSlot';

export function create(deps: LayerCoreDeps): EyeRuntime {
  return {
    glintRenderer: createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    meshBodies: deps.meshBodies,
    // The `foreground:0` row the eye draws on: no MSAA, the body rows' depth convention.
    eye: createEyeSlot(
      deps.ctx.device,
      {
        colorFormat: HDR_TARGET_FORMAT,
        depthFormat: FOREGROUND_DEPTH_FORMAT,
        sampleCount: 1,
        reversedZ: SLAB_REVERSED_Z[NEAR0]!,
      },
      deps.requestRender,
    ),
  };
}
