/**
 * createCloudPipelines — the two sprite-billboard pipelines (additive stars
 * into the aggregate, transmittance dust into `sceneTex`), built from the
 * runtime's own specs (`milkyWayCloudStarPipeline` / `milkyWayCloudDustPipeline`)
 * so the tool cannot drift from the app's shaders, vertex layouts or blends.
 * ONE uniform buffer per pass, never shared — two writes before either pass
 * runs would silently hand the star pass the dust pass's viewport.
 */
import { MILKY_WAY_CLOUD_LAYOUT } from '../../../../../src/layers/milkyWay/cloud/render/layouts/milkyWayCloudLayout';
import { milkyWayCloudDustPipeline } from '../../../../../src/layers/milkyWay/cloud/render/pipelines/milkyWayCloudDustPipeline';
import { milkyWayCloudStarPipeline } from '../../../../../src/layers/milkyWay/cloud/render/pipelines/milkyWayCloudStarPipeline';
import { bindGroupLayout } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { renderPipeline } from '../../../../../packages/shared/src/services/gpu/pipelines/renderPipeline';
import { MILKY_WAY_CLOUD_UNIFORM_BUFFER_SIZE } from '../../../../../src/data/milkyWay/milkyWayCloudUniformBufferSize';

export type CloudPipelineDeps = {
  readonly device: GPUDevice;
  readonly hdrFormat: GPUTextureFormat;
};

export type CloudPipelines = {
  /** Own their own storage — the caller wraps both in its ownership ledger, same idiom as `bakeVolumeTexture`'s returned textures. */
  readonly starUbo: GPUBuffer;
  readonly dustUbo: GPUBuffer;
  readonly starPipe: GPURenderPipeline;
  readonly dustPipe: GPURenderPipeline;
  readonly starBG: GPUBindGroup;
  readonly dustBG: GPUBindGroup;
};

export async function createCloudPipelines(deps: CloudPipelineDeps): Promise<CloudPipelines> {
  const { device, hdrFormat } = deps;

  const makeCloudUniformBuffer = (label: string): GPUBuffer =>
    device.createBuffer({
      label,
      size: MILKY_WAY_CLOUD_UNIFORM_BUFFER_SIZE,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
    });
  const starUbo = makeCloudUniformBuffer('galaxy:starUniforms');
  const dustUbo = makeCloudUniformBuffer('galaxy:dustUniforms');

  // The aggregate offscreen is `rgba16float` like `sceneTex`, so one HDR
  // format describes both. Dust draws FULL-RES into `sceneTex`, not the
  // aggregate: multiplicative transmittance must land on the real accumulation.
  const [starPipe, dustPipe] = await Promise.all([
    renderPipeline(device, milkyWayCloudStarPipeline({ targetFormat: hdrFormat })),
    renderPipeline(device, milkyWayCloudDustPipeline({ targetFormat: hdrFormat })),
  ]);

  const layout = bindGroupLayout(device, MILKY_WAY_CLOUD_LAYOUT);
  const starBG = device.createBindGroup({
    label: 'galaxy:cloudBG-star',
    layout,
    entries: [{ binding: 0, resource: { buffer: starUbo } }],
  });
  const dustBG = device.createBindGroup({
    label: 'galaxy:cloudBG-dust',
    layout,
    entries: [{ binding: 0, resource: { buffer: dustUbo } }],
  });

  return { starUbo, dustUbo, starPipe, dustPipe, starBG, dustBG };
}
