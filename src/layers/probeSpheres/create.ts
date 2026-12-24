import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { ProbeSpheresRuntime } from './@types/ProbeSpheresRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createStarPointRenderer } from '../../services/gpu/renderers/starPoints/render/starPointRenderer';

/** the Layer's own glint renderer instance and the sink its mesh slots commit to. */
export async function create(deps: LayerCoreDeps): Promise<ProbeSpheresRuntime> {
  return {
    glintRenderer: createStarPointRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
    meshBodies: deps.meshBodies,
  };
}
