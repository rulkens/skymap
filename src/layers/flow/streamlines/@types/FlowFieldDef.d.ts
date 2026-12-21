import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { FloatScratchSpec } from '../../../../@types/rendering/resources/FloatScratchSpec';
import type { StorageBufferSpec } from '../../../../@types/rendering/resources/StorageBufferSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { FlowCubeShape } from './FlowCubeShape';
import type { FlowCubeRecord } from './FlowCubeRecord';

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
    /** Particle xyz + age, shared by both modes; written by the seed and advect computes. */
    part: StorageBufferSpec;

    /** A ring of (xyz, speed) per particle for the ribbon; written by the advect and streamline computes. */
    trail: StorageBufferSpec;

    /** Advect's carried distance per particle; written and read by the advect compute. */
    acc: StorageBufferSpec;

    /** Integrator parameters, written each step by `encodeFlow` and read by the computes. */
    integratorUniforms: UniformBufferSpec;

    /** Ribbon camera block, written each draw by `drawFlowRibbons`. */
    camUniforms: UniformBufferSpec;
    /** The committed cube's texture, keyed by its shape (`flowCubeKey`); empty until `uploadFlowField`. */
    cubes: KeyedSpec<FlowCubeRecord, FlowCubeShape>;
    cubeSampler: SamplerSpec;
    /** The cube's model matrix, built once per upload and read every draw. */
    cubeModel: FloatScratchSpec;
  }
>;
