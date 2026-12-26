import type { BloomDef } from './BloomDef';
import type { Renderer } from './Renderer';

/**
 * The dual-filter bloom mip pyramid: bright prefilter, Karis downsample, additive tent
 * upsample, strength-scaled fold. It owns pipelines, sampler and uniforms but NO textures
 * (`renderTargets` rows, recreated on resize): each `drawBloom*` records one draw into a pass
 * the caller opened. `srcTexelSize` is `1 / source-pixel-size`, so tap offsets are in the
 * SOURCE level's texels. `encodeBloom` holds the pass order.
 */
export type BloomRenderer = Renderer<BloomDef>;
