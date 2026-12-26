import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { BlackHolesRuntime } from './@types/BlackHolesRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createBlackHoleLensingRenderer } from './lensing/render/blackHoleLensingRenderer';
import { createBlackHoleLutSlot } from './lensing/load/blackHoleLutSlot';
import { SGR_A_STAR_ENTRY } from './sources/sgrAStar';
import { createBodyGlintRenderer } from '../../services/gpu/renderers/bodies/render/bodyGlintRenderer';

/**
 * the lens renderer and the marker's glint renderer. Boot-eager,
 * deliberately: the pipelines and the 2 KB LUT texture are a one-off cost, unlike the 50 MB
 * `sky-cubemap` target, which is lazy (`allocateWhen`). The LUT's contents come from `lutSlot`.
 */
export async function create(deps: LayerCoreDeps): Promise<BlackHolesRuntime> {
  const lensRenderer = createBlackHoleLensingRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  return {
    lensRenderer,
    lutSlot: createBlackHoleLutSlot(lensRenderer),
    markerRenderer: createBodyGlintRenderer(deps.ctx.device, HDR_TARGET_FORMAT),
    pickCode: deps.pickCode(SGR_A_STAR_ENTRY.id),
  };
}
