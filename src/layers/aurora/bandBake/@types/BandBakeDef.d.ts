import type { ComputePipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/ComputePipelineSpec';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { RendererDef } from '../../../../@types/rendering/RendererDef';

/**
 * The band bake's pipelines, keyed by shader entry point (`shaders/aurora/bandBake/`). It owns no
 * resource: a bake's scratch lives for that bake, and the band it makes is the band slot's.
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
  Record<never, never>
>;
