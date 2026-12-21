import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FlowFieldGpu } from './FlowFieldGpu';

/**
 * The CF4++ flow layer: one shared particle buffer set (`part` / `trail` / `acc`) for both modes,
 * the three compute kernels, the ribbon, and the committed cube under `field` ('field') once uploaded.
 * Sharing the set is safe because a mode or count change reseeds before the next integrate.
 */
export type FlowFieldDef = RendererDef<
  {
    seed: ComputePipelineSpec;
    advect: ComputePipelineSpec;
    streamline: ComputePipelineSpec;
    ribbon: RenderPipelineSpec;
  },
  {
    part: StorageBufferSpec;
    trail: StorageBufferSpec;
    acc: StorageBufferSpec;
    integratorUniforms: UniformBufferSpec;
    integratorScratch: ScratchSpec<Float32Array>;
    camUniforms: UniformBufferSpec;
    camScratch: ScratchSpec<Float32Array>;
    field: RegistrySpec<string, FlowFieldGpu>;
  }
>;
