import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { StorageBufferSpec } from '../../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';

/** The two noise bakes and the star grain's three bake kernels, and the volumes they fill. */
export type FieldVolumesDef = RendererDef<
  {
    dustNoiseBake: ComputePipelineSpec;
    warpNoiseBake: ComputePipelineSpec;
    /** The grain's bake chain: the point field, one box-filter step per mip, and the divide-by-mean pack. */
    starGrainPoints: ComputePipelineSpec;
    starGrainDownsample: ComputePipelineSpec;
    starGrainPack: ComputePipelineSpec;
  },
  {
    /** The two noise bakes: written once by `bakeFieldNoiseVolumes` on the field's first show, freed on field-off. */
    volumes: KeyedSpec<{ texture: TextureSpec }>;
    /** The star grain's mipped texture: refilled by `bakeStarGrain` whenever the contrast moves, freed on field-off. */
    starGrain: KeyedSpec<{ texture: TextureSpec }>;
    /**
     * The bake chain's scratch: about 9.6 MB of r32float levels plus 5.6 MB of pack staging (r16float
     * is not storage-writable), freed after each bake so it is not resident while the field is on.
     */
    starGrainScratch: KeyedSpec<{
      levels: TextureSpec;
      packed: StorageBufferSpec;
      params: UniformBufferSpec;
    }>;
    volumeSampler: SamplerSpec;
  }
>;
