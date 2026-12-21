import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { ProceduralInstancesGpu } from './ProceduralInstancesGpu';

/** The procedural-disk pick: its own uniforms and instance copy, so it never depends on what the visual draw last uploaded. */
export type ProceduralDiskPickDef = RendererDef<
  { pick: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: ScratchSpec<Float32Array>;
    instances: RegistrySpec<string, ProceduralInstancesGpu>;
  }
>;
