import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../../@types/rendering/resources/UniformBufferSpec';
import type { ProceduralInstancesGpu } from './ProceduralInstancesGpu';

/**
 * The procedural galaxy disks. Instances live in `instances` under 'instances', grown on demand:
 * the count tracks every galaxy in the 8 px+ band, which has no atlas cap to preallocate against.
 */
export type ProceduralDiskDef = RendererDef<
  { disk: RenderPipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: ScratchSpec<Float32Array>;
    instances: RegistrySpec<string, ProceduralInstancesGpu>;
  }
>;
