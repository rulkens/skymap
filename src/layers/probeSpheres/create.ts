/** create — the Layer's own glint renderer instance and the sink its mesh slots commit to. */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { ProbeSpheresRuntime } from './@types/ProbeSpheresRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/render/bodyGlintRenderer';

export async function create(deps: LayerCoreDeps): Promise<ProbeSpheresRuntime> {
  return {
    glintRenderer: createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    meshBodies: deps.meshBodies,
  };
}
