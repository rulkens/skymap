import type { JobFn } from '../../../../../../@types/rendering/JobFn';
import { compilePipeline } from '../../../../../../../packages/shared/src/services/gpu/pipelines/compilePipeline';
import { ready } from '../../../../../../services/gpu/ready';
import { releaseResources } from '../../../../../../services/gpu/resources/releaseResources';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import {
  STAR_GRAIN_KEY,
  STAR_GRAIN_LEVEL_OFFSETS,
  STAR_GRAIN_MIP_LEVELS,
  STAR_GRAIN_ROW_BYTES,
  STAR_GRAIN_SIZE,
} from '../../data/starGrainVolume.constants';
import { dispatchStarGrainDownsample } from '../dispatch/dispatchStarGrainDownsample';
import { dispatchStarGrainPack } from '../dispatch/dispatchStarGrainPack';
import { dispatchStarGrainPoints } from '../dispatch/dispatchStarGrainPoints';
import { STAR_GRAIN_BAKE_UNIFORMS } from '../uniforms/starGrainBakeUniforms';

/**
 * Refills every mip level of the star grain for this contrast exponent: the point field with the
 * contrast applied, a box-filtered chain down to its mean, then every level divided by that mean
 * and copied in, so `starGrain.wesl` reads a mean-1 value with no arithmetic of its own. The
 * texture is the SAME object each time, so bind groups built from it stay valid.
 *
 * Records into an encoder of its own and frees the scratch right after the submit (destroying
 * earlier would invalidate it); a contrast change re-makes the scratch, so only the final texture
 * stays resident. Drops out without allocating when `signal` aborted while the pipelines compiled
 * (the field went off, or a newer contrast superseded this one), so a stale bake never lands.
 */
export const bakeStarGrain: JobFn<
  FieldVolumesDef,
  [contrast: number, signal?: AbortSignal],
  void
> = async (renderer, contrast, signal) => {
  const { device, resources } = renderer;
  // The dispatches take the renderer's `Ready` view, so every spec is awaited, not only the grain's three.
  await Promise.all(
    Object.values(renderer.pipelines).map((spec) => compilePipeline(device, spec).promise),
  );
  if (signal?.aborted) return;
  const volumes = ready(device, renderer);
  if (volumes === null) throw new Error('fieldVolumes pipelines did not compile');
  const { texture } = resourcesFor(device, resources.starGrain, STAR_GRAIN_KEY);
  const { packed, params } = resourcesFor(device, resources.starGrainScratch, STAR_GRAIN_KEY);
  writeUniformBuffer(device, params, STAR_GRAIN_BAKE_UNIFORMS, { contrast });
  const encoder = device.createCommandEncoder({ label: 'galaxy:starGrainBake' });
  const pass = encoder.beginComputePass({ label: 'galaxy:starGrainBakePass' });
  dispatchStarGrainPoints(pass, volumes);
  for (let mip = 1; mip < STAR_GRAIN_MIP_LEVELS; mip++)
    dispatchStarGrainDownsample(pass, volumes, mip);
  for (let mip = 0; mip < STAR_GRAIN_MIP_LEVELS; mip++) dispatchStarGrainPack(pass, volumes, mip);
  pass.end();
  for (let mip = 0; mip < STAR_GRAIN_MIP_LEVELS; mip++) {
    const edge = STAR_GRAIN_SIZE >> mip;
    encoder.copyBufferToTexture(
      {
        buffer: packed,
        offset: STAR_GRAIN_LEVEL_OFFSETS[mip]!,
        bytesPerRow: STAR_GRAIN_ROW_BYTES,
        rowsPerImage: edge,
      },
      { texture, mipLevel: mip },
      [edge, edge, edge],
    );
  }
  device.queue.submit([encoder.finish()]);
  releaseResources(resources.starGrainScratch, STAR_GRAIN_KEY);
};
