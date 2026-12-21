/** create — the craft's own glint renderer instance. */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { MissionsRuntime } from './@types/MissionsRuntime';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/render/bodyGlintRenderer';
import { CRAFT_ENTRY } from './sources/craft';

export async function create(deps: LayerCoreDeps): Promise<MissionsRuntime> {
  return {
    glintRenderer: createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    pickCode: deps.pickCode(CRAFT_ENTRY.id),
    meshBodies: deps.meshBodies,
  };
}
