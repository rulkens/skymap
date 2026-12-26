import type { IsmTextureName } from '../../@types/IsmTextureName';
import { ISM_MAP_AZ } from '../../data/ismMapAz';
import { ISM_MAP_CARTESIAN_SIZE } from '../../data/ismMapCartesianSize.constants';
import { ISM_MAP_DUST_BLUR_FACTOR } from '../../data/ismMapDustBlurFactor.constants';
import { ISM_MAP_RINGS } from '../../data/ismMapRings';

const FULL: [number, number] = [ISM_MAP_AZ, ISM_MAP_RINGS];
const WORKING = GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING;

/**
 * Every ISM texture's shape, ~130 MB together, which is why they are keyed and not allocated at
 * boot. rgba16float where a lane carries raw values above 1 (the dust channel's rim overshoot) or
 * must stay filterable; r32float/rg32float only where a kernel needs one or two full-precision lanes.
 * COPY_DST on `map`, `dustBlur`, `cartesian` exists for the zero-fill `clearIsmMapOutput` does:
 * without it every clear is a silent validation failure that leaves the old map on screen.
 */
export const ISM_TEXTURES: Readonly<
  Record<IsmTextureName, { size: [number, number]; format: GPUTextureFormat; usage: number }>
> = {
  map: {
    size: FULL,
    format: 'rgba16float',
    usage: WORKING | GPUTextureUsage.COPY_SRC | GPUTextureUsage.COPY_DST,
  },
  dustBlur: {
    size: [ISM_MAP_AZ / ISM_MAP_DUST_BLUR_FACTOR, ISM_MAP_RINGS / ISM_MAP_DUST_BLUR_FACTOR],
    format: 'rgba16float',
    usage: WORKING | GPUTextureUsage.COPY_DST,
  },
  cartesian: {
    size: [ISM_MAP_CARTESIAN_SIZE, ISM_MAP_CARTESIAN_SIZE],
    format: 'rgba16float',
    usage: WORKING | GPUTextureUsage.COPY_DST,
  },
  fluidStateA: { size: FULL, format: 'rgba16float', usage: WORKING },
  fluidStateB: { size: FULL, format: 'rgba16float', usage: WORKING },
  fluidVelocity: { size: FULL, format: 'rgba16float', usage: WORKING },
  // Stars' own shear+curl advection: velocityTex's .z lane already carries the event stamp.
  fluidStarsVelocity: { size: FULL, format: 'rg32float', usage: WORKING },
  armForcing: {
    size: FULL,
    format: 'r32float',
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
  },
  // rgba16float, not rg16float: only r32/rgba8/rgba16/rgba32 are guaranteed write-access storage formats.
  orientation: {
    size: FULL,
    format: 'rgba16float',
    usage: WORKING | GPUTextureUsage.COPY_SRC,
  },
  orientationFieldBlur: { size: FULL, format: 'r32float', usage: WORKING },
  orientationFieldSmooth: { size: FULL, format: 'r32float', usage: WORKING },
  orientationTensorRaw: { size: FULL, format: 'rgba16float', usage: WORKING },
  orientationTensorBlur: { size: FULL, format: 'rgba16float', usage: WORKING },
  orientationTensorFinal: { size: FULL, format: 'rgba16float', usage: WORKING },
};
