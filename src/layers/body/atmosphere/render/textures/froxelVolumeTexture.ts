import { FROXEL_DIMS } from '../../data/froxelVolume';
import { FROXEL_FORMAT } from '../../data/lutFormat.constants';

/** The camera-aligned in-scatter and transmittance volumes: written through a storage view by the bake, sampled as a 3D texture by the apply. */
export const FROXEL_VOLUME_TEXTURE: Omit<GPUTextureDescriptor, 'label'> = {
  dimension: '3d',
  size: [FROXEL_DIMS.x, FROXEL_DIMS.y, FROXEL_DIMS.z],
  format: FROXEL_FORMAT,
  usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING,
};
