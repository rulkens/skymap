import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { RegistrySpec } from '../../../../@types/rendering/resources/RegistrySpec';
import type { ScratchSpec } from '../../../../@types/rendering/resources/ScratchSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { AsteroidKeplerRows } from './AsteroidKeplerRows';

/** The Kepler solver: one compute pipeline, its uniforms, and the catalog's GPU rows under key `rows` once uploaded. */
export type AsteroidKeplerDef = RendererDef<
  { solve: ComputePipelineSpec },
  {
    uniforms: UniformBufferSpec;
    scratch: ScratchSpec<Float32Array>;
    rows: RegistrySpec<string, AsteroidKeplerRows>;
  }
>;
