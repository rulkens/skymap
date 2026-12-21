import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { ResizableBufferSpec } from '../../../../@types/rendering/resources/ResizableBufferSpec';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The analytic field's draw: the seven splat and dust pipelines over the component buffers and the five per-pass headers. */
export type GalaxyFieldDef = RendererDef<
  Record<
    | 'fieldSplat'
    | 'hiiYoung'
    | 'hiiErosion'
    | 'hiiExtras'
    | 'dustMap'
    | 'dustTransmit'
    | 'dustPresent',
    RenderPipelineSpec
  >,
  Record<'hiiUniforms' | 'shellsUniforms' | 'youngUniforms' | 'digUniforms', UniformBufferSpec> & {
    /** One header per pass, never shared: two passes writing one buffer in a frame both land before either runs, so the last writer's target size would reach every tier's footprint gates. */
    fieldUniforms: UniformBufferSpec;
    /** Every mixture's world-space Gaussians plus the dust slice: rewritten whole by the `upload:field` row and the placement dispatches, regrown when the mixture outgrows it. */
    fieldComps: ResizableBufferSpec;
    /** The HII tiers' components (shells, young stars, DIG veil, extras), kept apart from `fieldComps` so each tier draws into its own target: rewritten by the `upload:hii` row. */
    hiiComps: ResizableBufferSpec;
    dustMapSampler: SamplerSpec;
  }
>;
