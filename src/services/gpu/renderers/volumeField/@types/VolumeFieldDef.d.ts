import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';

/**
 * The multi-field volume march. `march0/1/2` are the REGION variants (compiled out, steady,
 * fading). The volumes and detail-region textures are the caller's (`VolumeFieldResident`); this
 * holds only what the march adds per field. The placeholder pair is bound for every field drawn
 * without a region: the layout is shared, so group 2 must be set.
 */
export type VolumeFieldDef = RendererDef<
  {
    march0: RenderPipelineSpec;
    march1: RenderPipelineSpec;
    march2: RenderPipelineSpec;
    decay: RenderPipelineSpec;
  },
  {
    /** The unit cube the march is drawn over: 8 corners and the triangle indices. */
    cube: MeshBuffersSpec<'positions'>;
    /** r8unorm, BLUE_NOISE_MASK_SIZE wide, slices stacked vertically; the mask slot fills it. */
    jitterMask: TextureSpec;
    placeholderTexture: TextureSpec;
    placeholderUniforms: UniformBufferSpec;
    /** Each field's march settings and its fade opacity, per field id. */
    fields: KeyedSpec<{ uniforms: UniformBufferSpec; fade: UniformBufferSpec }>;
    /** Each colour ramp, per palette id; filled once by `volumePaletteLut`. */
    palettes: KeyedSpec<{ lut: TextureSpec }>;
    /** What a field's detail region reads (its box and fade), per field id. */
    regions: KeyedSpec<{ uniforms: UniformBufferSpec }>;
  }
>;
