import type { Ready } from '../../../../../@types/rendering/Ready';
import { releaseResources } from '../../../../../services/gpu/resources/releaseResources';
import { resourcesFor } from '../../../../../services/gpu/resources/resourcesFor';
import type { FieldVolumesDef } from '../@types/FieldVolumesDef';
import {
  STAR_GRAIN_KEY,
  STAR_GRAIN_LEVEL_OFFSETS,
  STAR_GRAIN_MIP_LEVELS,
  STAR_GRAIN_ROW_BYTES,
  STAR_GRAIN_SIZE,
} from '../data/starGrainVolume.constants';
import { dispatchStarGrainDownsample } from '../render/dispatch/dispatchStarGrainDownsample';
import { dispatchStarGrainPack } from '../render/dispatch/dispatchStarGrainPack';
import { dispatchStarGrainPoints } from '../render/dispatch/dispatchStarGrainPoints';
import { starGrainScratch } from './starGrainScratch';

/**
 * Refills every mip level of the star grain for this contrast exponent: the point field with the
 * contrast applied, a box-filtered chain down to its mean, then every level divided by that mean
 * and copied in, so `starGrain.wesl` reads a mean-1 value with no arithmetic of its own. The
 * texture is the SAME object each time, so bind groups built from it stay valid.
 *
 * It records into an encoder of its own and frees the scratch right after the submit: destroying
 * earlier would invalidate the submit, and a stage row cannot do it because the runner submits
 * after the row returns. A contrast change calls this again, which re-makes the scratch, so only
 * the final texture stays resident.
 */
export function bakeStarGrain(volumes: Ready<FieldVolumesDef>, contrast: number): void {
  const { device, resources } = volumes;
  const { texture } = resourcesFor(device, resources.starGrain, STAR_GRAIN_KEY);
  const { packed, params } = starGrainScratch(volumes);
  device.queue.writeBuffer(params, 0, new Float32Array([contrast, 0, 0, 0]));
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
}
