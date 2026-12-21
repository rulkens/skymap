import type { ComputePipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../../../@types/rendering/resources/SamplerSpec';
import type { TextureSpec } from '../../../../../../@types/rendering/resources/TextureSpec';

/** The three noise bakes, and the volumes they fill. */
export type FieldVolumesDef = RendererDef<
  {
    dustNoiseBake: ComputePipelineSpec;
    warpNoiseBake: ComputePipelineSpec;
    starGrainBake: ComputePipelineSpec;
  },
  {
    /** The three noise bakes (~17 MB): written once by `bakeFieldNoiseVolumes` on the field's first show, freed on field-off. */
    volumes: KeyedSpec<{ texture: TextureSpec }>;
    volumeSampler: SamplerSpec;
  }
>;
