/**
 * create — the band renderer and its additive upsample.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { ZoneOfAvoidanceRuntime } from './@types/ZoneOfAvoidanceRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createZoneOfAvoidanceRenderer } from './shell/render/zoneOfAvoidanceRenderer';
import { ZONE_OF_AVOIDANCE_ENTRY } from './sources/zone-of-avoidance';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';

export async function create(deps: LayerCoreDeps): Promise<ZoneOfAvoidanceRuntime> {
  const pickCode = deps.pickCode(ZONE_OF_AVOIDANCE_ENTRY.id);
  const renderer = createZoneOfAvoidanceRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const upsample = createAdditiveUpsampleRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  return { renderer, upsample, pickCode };
}
