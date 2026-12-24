import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { MissionsRuntime } from './@types/MissionsRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createStarPointRenderer } from '../../services/gpu/renderers/starPoints/render/starPointRenderer';
import { CRAFT_ENTRY } from './sources/craft';

/** the craft's own glint renderer instance. */
export async function create(deps: LayerCoreDeps): Promise<MissionsRuntime> {
  return {
    glintRenderer: createStarPointRenderer(deps.ctx.device, { targetFormat: HDR_TARGET_FORMAT }),
    pickCode: deps.pickCode(CRAFT_ENTRY.id),
    meshBodies: deps.meshBodies,
  };
}
