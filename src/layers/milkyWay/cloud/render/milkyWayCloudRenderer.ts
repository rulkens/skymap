/**
 * milkyWayCloudRenderer: the generated Milky Way point cloud, two passes. An ADDITIVE star pass
 * (into `mw-aggregate`, rationale in `milkyWayAggregateTarget.ts`) and a MULTIPLICATIVE-transmittance
 * dust pass (full-res HDR), and the compute generation of their instance buffers; both targets are `rgba16float`. Each pass owns its uniform buffer:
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
import { GENERATION_UBO } from '../../../../services/engine/galaxyGenerator/shared/generationUboLayout';
import { MILKY_WAY_CLOUD_CORNER_INDICES } from '../data/milkyWayCloudCornerIndices.constants';
import { MILKY_WAY_CLOUD_CORNER_POSITIONS } from '../data/milkyWayCloudCornerQuad.constants';
import { milkyWayCloudDustPipeline } from './pipelines/milkyWayCloudDustPipeline';
import { MILKY_WAY_GENERATE_DUST_PIPELINE } from './pipelines/milkyWayGenerateDustPipeline';
import { MILKY_WAY_GENERATE_STARS_PIPELINE } from './pipelines/milkyWayGenerateStarsPipeline';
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
      // `ready()` asks for the generation pipelines only once v1 draws; v2 never compiles them.
      pipelines: {
        stars: milkyWayCloudStarPipeline(opts),
        dust: milkyWayCloudDustPipeline(opts),
        generateStars: MILKY_WAY_GENERATE_STARS_PIPELINE,
        generateDust: MILKY_WAY_GENERATE_DUST_PIPELINE,
      },
      resources: {
        starUniforms: uniformBuffer('milkyWayCloud-star-uniforms', uniformBytes),
        dustUniforms: uniformBuffer('milkyWayCloud-dust-uniforms', uniformBytes),
        generationUniforms: uniformBuffer('galaxy:mwGenUbo', GENERATION_UBO.byteLength),
        corner: meshBuffers(
          'milkyWayCloud-corner-quad',
          [MILKY_WAY_CLOUD_CORNER_POSITIONS],
          MILKY_WAY_CLOUD_CORNER_INDICES,
        ),
      },
    }),
  );
}
