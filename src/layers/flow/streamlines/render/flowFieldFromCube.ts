/**
 * flowFieldFromCube — upload an already-decoded velocity cube to the GPU and
 * return its `FlowField` handle.
 *
 * Synchronous (no fetch): the demand-driven flow asset slot fetches the `.scfd`
 * itself through its own progress/abort machinery (`fetchWithProgress`), then
 * hands the decoded `ScalarCube` straight here so the upload needs no second
 * network round-trip.
 *
 * The voxels become an N³ `rgba16float` 3D texture — rgb = velocity (km/s) in
 * the cube's native frame, a = overdensity δ.  The buffer is C-order
 * `[z][y][x][c]` f16 RGBA (x fastest, z outer), exactly the layout WebGPU's
 * `writeTexture` walks with `bytesPerRow = n * 4 channels * 2 bytes` and
 * `rowsPerImage = n`.  The cube's `Uint16Array` holds the raw 2-byte f16
 * representation, so the upload is a straight copy with no per-element
 * conversion.
 */

import type { FlowField } from '../@types/FlowField';
import type { ScalarCube } from '../../../../../packages/shared/src/@types/data/volume/ScalarCube';
import { gpuTextureFormatForChannels } from '../../../../utils/gpu/gpuTextureFormatForChannels';
import { flowFieldMetaFromCube } from '../utils/flowFieldMetaFromCube';
import { textureSpec } from '../../../../services/gpu/resources/textureSpec';
import { createTextureResource } from '../../../../services/gpu/resources/createTextureResource';
import { sampler } from '../../../../services/gpu/resources/sampler';
import { samplerSpec } from '../../../../services/gpu/resources/samplerSpec';

const FLOW_CUBE_SAMPLER = samplerSpec('flow-field-cube', {
  magFilter: 'linear',
  minFilter: 'linear',
});

export function flowFieldFromCube(device: GPUDevice, cube: ScalarCube): FlowField {
  const meta = flowFieldMetaFromCube(cube);

  const n = meta.n;
  const texture = createTextureResource(
    device,
    textureSpec('flow-field-cube', {
      size: [n, n, n],
      dimension: '3d',
      format: gpuTextureFormatForChannels(cube.channels),
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    }),
  );
  // bytesPerRow = n voxels * 4 channels * 2 bytes (f16); rowsPerImage = n.
  device.queue.writeTexture({ texture }, cube.voxels, { bytesPerRow: n * 4 * 2, rowsPerImage: n }, [
    n,
    n,
    n,
  ]);

  const flowSampler = sampler(device, FLOW_CUBE_SAMPLER);

  return {
    textureView: texture.createView(),
    sampler: flowSampler,
    meta,
    texture,
  };
}
