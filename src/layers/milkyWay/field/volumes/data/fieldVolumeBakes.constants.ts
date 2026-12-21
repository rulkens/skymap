import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { FieldVolumeName } from '../@types/FieldVolumeName';

import DUST_NOISE_BAKE from '../../../../../services/gpu/shaders/milkyWay/field/dustNoiseBake.wesl?static';
import STAR_GRAIN_BAKE from '../../../../../services/gpu/shaders/milkyWay/field/starGrainBake.wesl?static';
import WARP_NOISE_BAKE from '../../../../../services/gpu/shaders/milkyWay/field/warpNoiseBake.wesl?static';

/** Fixed octave bands, no camera or galaxy input, so each bakes once. `workgroupSize` is its shader's own `@workgroup_size`. */
export const FIELD_VOLUME_BAKES: Readonly<
  Record<
    FieldVolumeName,
    { readonly shader: ShaderSource; readonly size: number; readonly workgroupSize: number }
  >
> = {
  dustNoise: { shader: DUST_NOISE_BAKE, size: 128, workgroupSize: 4 },
  // 64, not 128: three octaves of low-frequency value noise over an 8-cell lattice resolve fine here.
  warpNoise: { shader: WARP_NOISE_BAKE, size: 64, workgroupSize: 4 },
  starGrain: { shader: STAR_GRAIN_BAKE, size: 128, workgroupSize: 4 },
};
