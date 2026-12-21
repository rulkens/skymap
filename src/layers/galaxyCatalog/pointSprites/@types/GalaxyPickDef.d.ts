import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** The point-pick draw: its own uniform buffer (the visual pass's is never touched) and a zeroed fade buffer the shared vertex layout still binds. */
export type GalaxyPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    /** Zeroed fade block the shared vertex layout still binds at `@group(1)`; never written. */
    dummyFade: UniformBufferSpec;
  }
>;
