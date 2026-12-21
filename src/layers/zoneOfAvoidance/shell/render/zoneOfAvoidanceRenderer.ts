/**
 * zoneOfAvoidanceRenderer: the translucent galactic-plane dust band, an analytic ray-marched
 * shell in the horizon shell's family: the fragment stage intersects each view ray with the
 * geometry, so it reads right from any camera position without a proxy mesh. The curved lettering
 * is a `Label3DProducer` drawn by the shared label renderer, not this one.
 */

import type { ZoneOfAvoidanceRenderer } from '../@types/ZoneOfAvoidanceRenderer';
import type { ZoneOfAvoidanceRendererOptions } from '../@types/ZoneOfAvoidanceRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { ZONE_OF_AVOIDANCE_UNIFORM_BYTES } from '../data/zoneOfAvoidanceUniformBytes';
import { createZoneOfAvoidanceScratch } from '../utils/createZoneOfAvoidanceScratch';
import { zoneOfAvoidanceBandPipeline } from './pipelines/zoneOfAvoidanceBandPipeline';
import { zoneOfAvoidancePickPipeline } from './pipelines/zoneOfAvoidancePickPipeline';

export function createZoneOfAvoidanceRenderer(
  device: GPUDevice,
  opts: ZoneOfAvoidanceRendererOptions,
): ZoneOfAvoidanceRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'zoneOfAvoidance',
      specs: { band: zoneOfAvoidanceBandPipeline(opts), pick: zoneOfAvoidancePickPipeline() },
      resources: {
        uniforms: uniformBuffer('zoneOfAvoidance-uniform-buffer', ZONE_OF_AVOIDANCE_UNIFORM_BYTES),
        scratch: scratch('zoneOfAvoidance-scratch', createZoneOfAvoidanceScratch),
      },
    }),
  );
}
