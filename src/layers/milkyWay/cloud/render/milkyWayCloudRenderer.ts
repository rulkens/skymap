/**
 * milkyWayCloudRenderer: the generated Milky Way point cloud, two passes. An ADDITIVE star pass
 * (into `mw-aggregate`, rationale in `milkyWayAggregateTarget.ts`) and a MULTIPLICATIVE-transmittance
 * dust pass (full-res HDR); both targets are `rgba16float`. Each pass owns its uniform buffer:
 * `queue.writeBuffer` orders against `queue.submit`, not the passes between, so two writes to one
 * buffer in a frame would both land first and the second would win for both.
 */

import type { MilkyWayCloudRenderer } from '../@types/MilkyWayCloudRenderer';
import type { MilkyWayCloudRendererOptions } from '../@types/MilkyWayCloudRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { meshBuffers } from '../../../../services/gpu/resources/meshBuffers';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import STARS from '../../../../services/gpu/shaders/milkyWay/sprites/stars.wesl?static';
import { MILKY_WAY_CLOUD_CORNER_INDICES } from '../data/milkyWayCloudCornerIndices';
import { MILKY_WAY_CLOUD_CORNER_POSITIONS } from '../data/milkyWayCloudCornerQuad';
import { milkyWayCloudDustPipeline } from './pipelines/milkyWayCloudDustPipeline';
import { milkyWayCloudStarPipeline } from './pipelines/milkyWayCloudStarPipeline';

export function createMilkyWayCloudRenderer(
  device: GPUDevice,
  opts: MilkyWayCloudRendererOptions,
): MilkyWayCloudRenderer {
  // Stars and dust read the identical io.wesl `Uniforms`, so one struct sizes both buffers.
  const uniformBytes = STARS.structs.Uniforms.uniform.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'milkyWayCloud',
      specs: { stars: milkyWayCloudStarPipeline(opts), dust: milkyWayCloudDustPipeline(opts) },
      resources: {
        starUniforms: uniformBuffer('milkyWayCloud-star-uniforms', uniformBytes),
        dustUniforms: uniformBuffer('milkyWayCloud-dust-uniforms', uniformBytes),
        corner: meshBuffers(
          'milkyWayCloud-corner-quad',
          [MILKY_WAY_CLOUD_CORNER_POSITIONS],
          MILKY_WAY_CLOUD_CORNER_INDICES,
        ),
      },
    }),
  );
}
