import type { JobFn } from '../../../../../@types/rendering/JobFn';
import type { MilkyWayCloudBuffers } from '../../@types/MilkyWayCloudBuffers';
import type { MilkyWayCloudDef } from '../../@types/MilkyWayCloudDef';
import { compilePipeline } from '../../../../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import { MILKY_WAY_GALAXY_PARAMS } from '../../../../../data/milkyWay/milkyWayGalaxyParams';
import { carveDustLayout } from '../../../../../services/engine/galaxyGenerator/v1/carveDustLayout';
import { carveStarLayout } from '../../../../../services/engine/galaxyGenerator/v1/carveStarLayout';
import { classifyHubbleType } from '../../../../../services/engine/galaxyGenerator/shared/classifyHubbleType';
import { describeGalaxy } from '../../../../../services/engine/galaxyGenerator/shared/describeGalaxy';
import { encodeGeneration } from '../../../../../services/engine/galaxyGenerator/v1/encodeGeneration';
import { GEN_RECORD_BYTES } from '../../../../../services/engine/galaxyGenerator/v1/genRecordBytes';
import { generationUniformValues } from '../../../../../services/engine/galaxyGenerator/v1/generationUniformValues';
import { GENERATION_UNIFORMS } from '../../../../../services/engine/galaxyGenerator/shared/generationUniformsLayout';
import { splitStarBudget } from '../../../../../services/engine/galaxyGenerator/v1/splitStarBudget';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { createResource } from '../../../../../services/gpu/resources/createResource';
import { storageBuffer } from '../../../../../services/gpu/resources/storageBuffer';

/**
 * Generate the v1 cloud's star and dust buffers at `count` stars, on the GPU. Awaits the two
 * generation compiles, so the first call (first frame v1 draws; v2 never calls it) is what pays
 * for them, not boot. Write, encode, submit on the device's one queue: the compute passes see the
 * `writeBuffer`'d uniforms with no readback and no fence.
 */
export const generateMilkyWayCloud: JobFn<
  MilkyWayCloudDef,
  [count: number],
  MilkyWayCloudBuffers
> = async (cloud, count) => {
  const { device, pipelines: specs, resources } = cloud;
  const [stars, dust] = (await Promise.all([
    compilePipeline(device, specs.generateStars).promise,
    compilePipeline(device, specs.generateDust).promise,
  ])) as [GPUComputePipeline, GPUComputePipeline];

  const params = {
    ...MILKY_WAY_GALAXY_PARAMS,
    legacy: { ...MILKY_WAY_GALAXY_PARAMS.legacy, starCount: count },
  };
  const category = classifyHubbleType(params.type);
  const budget = splitStarBudget(category, params);
  const starLayout = carveStarLayout(category, params, budget);
  const dustLayout = carveDustLayout(category, params, budget);

  // A zero-capacity star layout isn't expected for this preset (every category's split seeds
  // bulge/disk/halo), but a zero-size GPUBuffer is invalid, so clamp to one record.
  const starBuf = createResource(
    device,
    storageBuffer(Math.max(1, starLayout.capacity) * GEN_RECORD_BYTES, { vertex: true }),
    'galaxy:mwStarVB',
  );
  // Omitted when the carve yields no dust capacity (an ineligible category).
  const dustBuf =
    dustLayout.capacity > 0
      ? createResource(
          device,
          storageBuffer(dustLayout.capacity * GEN_RECORD_BYTES, { vertex: true }),
          'galaxy:mwDustVB',
        )
      : null;

  // Local frame: `extra = null`, placement is the draw-side model matrix.
  writeUniformBuffer(
    device,
    resources.generationUniforms,
    GENERATION_UNIFORMS,
    generationUniformValues(describeGalaxy(params), params, budget, null),
  );
  const encoder = device.createCommandEncoder({ label: 'galaxy:mwGenerate' });
  encodeGeneration({
    device,
    encoder,
    pipelines: { stars, dust },
    ubo: resources.generationUniforms,
    starBuf,
    starLayout,
    dustBuf,
    dustLayout,
  });
  device.queue.submit([encoder.finish()]);

  return { starBuf, starCount: starLayout.capacity, dustBuf, dustCount: dustLayout.capacity };
};
