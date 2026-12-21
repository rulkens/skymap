import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { MeshBuffersSpec } from '../../../../../@types/rendering/resources/MeshBuffersSpec';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { VolumeFieldGpu } from './VolumeFieldGpu';
import type { VolumeRegionGpu } from './VolumeRegionGpu';

/**
 * The multi-field volume march. `march0/1/2` are the REGION variants (compiled out, steady,
 * fading). `fields` and `regions` are keyed by field id and filled by `uploadVolumeField` and
 * `attachVolumeRegion`. The placeholder pair is bound for every field drawn without a region:
 * the layout is shared, so group 2 must be set.
 */
export type VolumeFieldDef = RendererDef<
  {
    march0: RenderPipelineSpec;
    march1: RenderPipelineSpec;
    march2: RenderPipelineSpec;
    decay: RenderPipelineSpec;
  },
  {
    cube: MeshBuffersSpec;
    /** r8unorm, BLUE_NOISE_MASK_SIZE wide, slices stacked vertically; the mask slot fills it. */
    jitterMask: TextureSpec;
    placeholderTexture: TextureSpec;
    placeholderUniforms: UniformBufferSpec;
    fields: RegistrySpec<string, VolumeFieldGpu>;
    regions: RegistrySpec<string, VolumeRegionGpu>;
  }
>;
