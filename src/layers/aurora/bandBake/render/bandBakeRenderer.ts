import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import type { BandBakeRenderer } from '../@types/BandBakeRenderer';
import { BAND_STROKES_PIPELINE } from './pipelines/bandStrokesPipeline';
import { bandDistancePipeline } from './pipelines/bandDistancePipeline';
import { bandFlowPipeline } from './pipelines/bandFlowPipeline';
import { bandPressurePipeline } from './pipelines/bandPressurePipeline';
import { dyeReachPipeline } from './pipelines/dyeReachPipeline';
import { fineFluidPipeline } from './pipelines/fineFluidPipeline';

/**
 * bandBakeRenderer: the band-scale pattern baked on the GPU from a seed. It draws nothing in a
 * frame: `bakeAuroraBand` runs its pipelines, in encoders of its own.
 */
export function createBandBakeRenderer(device: GPUDevice): BandBakeRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'aurora-band-bake',
      pipelines: {
        seedFlow: bandFlowPipeline({ entry: 'seedFlow' }),
        advectFlow: bandFlowPipeline({ entry: 'advectFlow' }),
        divergenceOf: bandFlowPipeline({ entry: 'divergenceOf' }),
        projectFlow: bandFlowPipeline({ entry: 'projectFlow' }),
        spreadFlow: bandFlowPipeline({ entry: 'spreadFlow' }),
        smoothPressure: bandPressurePipeline({ entry: 'smoothPressure' }),
        restrictResidual: bandPressurePipeline({ entry: 'restrictResidual' }),
        prolongCorrection: bandPressurePipeline({ entry: 'prolongCorrection' }),
        seedNearest: bandDistancePipeline({ entry: 'seedNearest' }),
        floodNearest: bandDistancePipeline({ entry: 'floodNearest' }),
        measureLines: bandDistancePipeline({ entry: 'measureLines' }),
        seedDye: fineFluidPipeline({ entry: 'seedDye' }),
        seedShear: fineFluidPipeline({ entry: 'seedShear' }),
        carrierOf: fineFluidPipeline({ entry: 'carrierOf' }),
        carryVelocity: fineFluidPipeline({ entry: 'carryVelocity' }),
        returnVelocity: fineFluidPipeline({ entry: 'returnVelocity' }),
        correctVelocity: fineFluidPipeline({ entry: 'correctVelocity' }),
        carryDye: fineFluidPipeline({ entry: 'carryDye' }),
        returnDye: fineFluidPipeline({ entry: 'returnDye' }),
        correctDye: fineFluidPipeline({ entry: 'correctDye' }),
        advectPoints: fineFluidPipeline({ entry: 'advectPoints' }),
        keepStage: fineFluidPipeline({ entry: 'keepStage' }),
        seedReach: dyeReachPipeline({ entry: 'seedReach' }),
        floodReach: dyeReachPipeline({ entry: 'floodReach' }),
        writeStage: dyeReachPipeline({ entry: 'writeStage' }),
        strokes: BAND_STROKES_PIPELINE,
      },
      resources: {},
    }),
  );
}
