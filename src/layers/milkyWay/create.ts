/**
 * create — the five handles, in construction order: the pick impostor, the
 * generated cloud, its two-pass renderer, the additive upsample (shared by
 * the aggregate offscreen and the field targets), and the v2 field's slot,
 * which builds no host until the field part is on.
 */

import type { LayerCoreDeps } from '../../@types/engine/layer/LayerCoreDeps';
import type { MilkyWayRuntime } from './@types/MilkyWayRuntime';

import { SLAB_REVERSED_Z, NEAR0 } from '../../services/engine/frame/slabs';
import { HDR_TARGET_FORMAT } from '../../data/renderTargetFormats';
import { createMilkyWayPickRenderer } from './picking/render/milkyWayPickRenderer';
import { createMilkyWayCloud } from './cloud/render/milkyWayCloud';
import { createMilkyWayCloudRenderer } from './cloud/render/milkyWayCloudRenderer';
import { MILKY_WAY_ENTRY } from './sources/milky-way';
import { createAdditiveUpsampleRenderer } from '../../services/gpu/renderers/upsample/render/additiveUpsampleRenderer';
import { createFieldHostSlot } from './field/host/subsystems/createFieldHostSlot';
import { createGalaxyFieldHost } from './field/host/subsystems/createGalaxyFieldHost';
import { milkyWayFieldHostTuningFor } from './field/host/utils/milkyWayFieldHostTuningFor';
import { DUST_MAP_FORMAT } from './field/host/data/dustMapFormat';
import { APP_FIELD_TARGET_IDS } from './field/data/appFieldTargetIds';

export async function create(deps: LayerCoreDeps): Promise<MilkyWayRuntime> {
  const pickCode = deps.pickCode(MILKY_WAY_ENTRY.id);
  const pickRenderer = createMilkyWayPickRenderer(deps.ctx.device, {
    reversedZ: SLAB_REVERSED_Z[NEAR0]!,
  });
  const cloudRenderer = createMilkyWayCloudRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  const additiveUpsample = createAdditiveUpsampleRenderer(deps.ctx.device, {
    targetFormat: HDR_TARGET_FORMAT,
  });
  // Generates nothing yet: `milkyWayPlanner` reconciles it on the live setting
  // the first frame v1 draws.
  const cloud = createMilkyWayCloud(deps.ctx.device);
  return {
    pickCode,
    pickRenderer,
    cloud,
    cloudRenderer,
    additiveUpsample,
    fieldHost: createFieldHostSlot({
      create: async () =>
        (
          await createGalaxyFieldHost(deps.ctx.device, {
            hdrFormat: HDR_TARGET_FORMAT,
            dustMapFormat: DUST_MAP_FORMAT,
            targetIds: APP_FIELD_TARGET_IDS,
            // The app renders on demand, and the landing sets `invMeanNorm`.
            onIsmMapLanded: deps.requestRender,
          })
        ).host,
      tuningFor: milkyWayFieldHostTuningFor(),
    }),
  };
}
