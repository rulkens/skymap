import type { EncodeFn } from '../../../../../../@types/rendering/EncodeFn';
import type { FieldVolumesDef } from '../../@types/FieldVolumesDef';
import { resourcesFor } from '../../../../../../services/gpu/resources/resourcesFor';
import {
  STAR_GRAIN_KEY,
  STAR_GRAIN_LEVEL_OFFSETS,
  STAR_GRAIN_MIP_LEVELS,
  STAR_GRAIN_ROW_BYTES,
  STAR_GRAIN_SIZE,
} from '../../data/starGrainVolume.constants';
import { starGrainScratch } from '../../utils/starGrainScratch';
import { dispatchStarGrainDownsample } from '../dispatch/dispatchStarGrainDownsample';
import { dispatchStarGrainPack } from '../dispatch/dispatchStarGrainPack';
import { dispatchStarGrainPoints } from '../dispatch/dispatchStarGrainPoints';

/**
 * Refills every mip level of the star grain for this contrast exponent: the point field with the
 * contrast applied, a box-filtered chain down to its mean, then every level divided by that mean
 * and copied in, so `starGrain.wesl` reads a mean-1 value with no arithmetic of its own. The
 * texture is the SAME object each time, so bind groups built from it stay valid. The scratch is
 * made here if absent; the caller frees it once this encoder is submitted (`bakeStarGrain`).
 */
export const encodeStarGrainBake: EncodeFn<FieldVolumesDef, [contrast: number]> = (
  encoder,
  volumes,
  contrast,
) => {
  const { texture } = resourcesFor(volumes.device, volumes.resources.starGrain, STAR_GRAIN_KEY);
  const { packed, params } = starGrainScratch(volumes);
  volumes.device.queue.writeBuffer(params, 0, new Float32Array([contrast, 0, 0, 0]));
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
};
