/**
 * create — the band renderer and its additive upsample.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { ZoneOfAvoidanceRuntime } from './@types/ZoneOfAvoidanceRuntime';

import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createZoneOfAvoidanceRenderer } from './shell/render/zoneOfAvoidanceRenderer';
import { ZONE_OF_AVOIDANCE_ENTRY } from './sources/zone-of-avoidance';
import { createAdditiveUpsample } from '../../services/gpu/passes/additiveUpsample';

export async function create(deps: LayerCoreDeps): Promise<ZoneOfAvoidanceRuntime> {
  const pickCode = deps.pickCode(ZONE_OF_AVOIDANCE_ENTRY.id);
  const [renderer, upsample] = await Promise.all([
    createZoneOfAvoidanceRenderer(deps.ctx.device, HDR_TARGET_FORMAT, pickCode),
    createAdditiveUpsample(deps.ctx.device, HDR_TARGET_FORMAT),
  ]);
  return { renderer, upsample, pickCode };
}
