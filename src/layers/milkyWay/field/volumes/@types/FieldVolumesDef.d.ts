import type { ComputePipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../../@types/rendering/resources/SamplerSpec';
import type { TextureSpec } from '../../../../../@types/rendering/resources/TextureSpec';

/** The three noise bakes, and the volumes they fill: a keyed texture per name, resident only after a bake. */
export type FieldVolumesDef = RendererDef<
  {
    dustNoiseBake: ComputePipelineSpec;
    warpNoiseBake: ComputePipelineSpec;
    starGrainBake: ComputePipelineSpec;
  },
  { volumes: KeyedSpec<{ texture: TextureSpec }>; volumeSampler: SamplerSpec }
>;
