import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';
import type { KeyedSpec } from '../../../../@types/rendering/resources/KeyedSpec';
import type { SamplerSpec } from '../../../../@types/rendering/resources/SamplerSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';
import type { BandBakeLevelSpecs } from './BandBakeLevelSpecs';
import type { BandBakeWorkSpecs } from './BandBakeWorkSpecs';

/**
 * The band bake's pipelines, keyed by shader entry point (`shaders/aurora/bandBake/`), its few
 * standing uniforms, and the keyed sets one bake makes and releases.
 */
export type BandBakeDef = RendererDef<
  {
    seedFlow: ComputePipelineSpec;
    advectFlow: ComputePipelineSpec;
    divergenceOf: ComputePipelineSpec;
    projectFlow: ComputePipelineSpec;
    spreadFlow: ComputePipelineSpec;
    smoothPressure: ComputePipelineSpec;
    restrictResidual: ComputePipelineSpec;
    prolongCorrection: ComputePipelineSpec;
    seedNearest: ComputePipelineSpec;
    floodNearest: ComputePipelineSpec;
    measureLines: ComputePipelineSpec;
    seedDye: ComputePipelineSpec;
    seedShear: ComputePipelineSpec;
    carrierOf: ComputePipelineSpec;
    carryVelocity: ComputePipelineSpec;
    returnVelocity: ComputePipelineSpec;
    correctVelocity: ComputePipelineSpec;
    carryDye: ComputePipelineSpec;
    returnDye: ComputePipelineSpec;
    correctDye: ComputePipelineSpec;
    advectPoints: ComputePipelineSpec;
    keepStage: ComputePipelineSpec;
    seedReach: ComputePipelineSpec;
    floodReach: ComputePipelineSpec;
    writeStage: ComputePipelineSpec;
    strokes: RenderPipelineSpec;
  },
  {
    tileSampler: SamplerSpec;
    bandFlow: UniformBufferSpec;
    fineFlow: UniformBufferSpec;
    /** The fine fluid ahead of the first stage, with the band's flow held still, and after it. */
    fineLeading: UniformBufferSpec;
    fineRiding: UniformBufferSpec;
    dyeRaster: UniformBufferSpec;
    shearRaster: UniformBufferSpec;
    coreRaster: UniformBufferSpec;
    reach: UniformBufferSpec;
    /** One bake's scratch buffers and strokes tile. */
    work: KeyedSpec<BandBakeWorkSpecs, { readonly points: Float32Array }>;
    /** Keyed per grid and level. */
    levels: KeyedSpec<BandBakeLevelSpecs, { readonly size: readonly [number, number] }>;
    /** Keyed by the line flood's index. */
    jumps: KeyedSpec<{ grid: UniformBufferSpec }>;
    /** Keyed by the dye flood's index. */
    floods: KeyedSpec<{ flood: UniformBufferSpec }>;
    /** Keyed by stage. */
    stages: KeyedSpec<{ grid: UniformBufferSpec; kept: UniformBufferSpec }>;
  }
>;
