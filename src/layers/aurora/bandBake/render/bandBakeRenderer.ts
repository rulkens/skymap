import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import type { BandBakeRenderer } from '../@types/BandBakeRenderer';
import { keyed } from '../../../../services/gpu/resources/keyed';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { BAND_FRAMES } from '../../band/data/auroraBand.constants';
import { AURORA_WRAP_SAMPLER } from '../../band/render/samplers/auroraWrapSampler';
import {
  BAND_FINE_SIZE,
  BAND_SCALAR_BYTES,
  BAND_SIZE,
  BAND_VEC2_BYTES,
} from '../data/bandBake.constants';
import { BAND_STROKES_TEXTURE } from './textures/bandStrokesTexture';
import { BAND_FINE_UNIFORMS } from './uniforms/fineUniforms';
import { BAND_FLOOD_UNIFORMS } from './uniforms/floodUniforms';
import { BAND_FLOW_UNIFORMS } from './uniforms/flowUniforms';
import { BAND_GRID_UNIFORMS } from './uniforms/gridUniforms';
import { BAND_KEPT_UNIFORMS } from './uniforms/keptUniforms';
import { BAND_PRESSURE_LEVEL_UNIFORMS } from './uniforms/pressureLevelUniforms';
import { BAND_RASTER_UNIFORMS } from './uniforms/rasterUniforms';
import { BAND_REACH_UNIFORMS } from './uniforms/reachUniforms';
import { BAND_STROKES_PIPELINE } from './pipelines/bandStrokesPipeline';
import { bandDistancePipeline } from './pipelines/bandDistancePipeline';
import { bandFlowPipeline } from './pipelines/bandFlowPipeline';
import { bandPressurePipeline } from './pipelines/bandPressurePipeline';
import { dyeReachPipeline } from './pipelines/dyeReachPipeline';
import { fineFluidPipeline } from './pipelines/fineFluidPipeline';

/**
 * The band-scale pattern baked from a seed; nothing draws in a frame. `bakeAuroraBand` runs, one
 * submit each (grids: band 1024x128, fine 2048x256; N fine and S band steps between stages):
 * stage 0      seed and project the band flow; measure the lines (flood) into field[0];
 *              raster shear strokes, seed and project the fine flow; raster dye strokes, seed dye;
 *              4N fine steps with the band still; measure again; keep dye, curl, line points
 * stages 1-15  N fine steps, the S band steps spread among them; measure into field[s]; keep
 * footprint    per stage, flood the distance to dye from the kept dye into footprint[s]
 * A fine step carries dye, points and velocity by the carrier (MacCormack), then projects.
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
      resources: {
        tileSampler: AURORA_WRAP_SAMPLER,
        bandFlow: uniformBuffer(BAND_FLOW_UNIFORMS.size),
        fineFlow: uniformBuffer(BAND_FLOW_UNIFORMS.size),
        fineLeading: uniformBuffer(BAND_FINE_UNIFORMS.size),
        fineRiding: uniformBuffer(BAND_FINE_UNIFORMS.size),
        dyeRaster: uniformBuffer(BAND_RASTER_UNIFORMS.size),
        shearRaster: uniformBuffer(BAND_RASTER_UNIFORMS.size),
        coreRaster: uniformBuffer(BAND_RASTER_UNIFORMS.size),
        reach: uniformBuffer(BAND_REACH_UNIFORMS.size),
        work: keyed((_key, { points }: { readonly points: Float32Array }) => {
          const bandCells = BAND_SIZE[0] * BAND_SIZE[1];
          const fineCells = BAND_FINE_SIZE[0] * BAND_FINE_SIZE[1];
          const bandVec2 = storageBuffer(bandCells * BAND_VEC2_BYTES);
          const fineVec2 = storageBuffer(fineCells * BAND_VEC2_BYTES);
          const bandScalar = storageBuffer(bandCells * BAND_SCALAR_BYTES);
          const fineScalar = storageBuffer(fineCells * BAND_SCALAR_BYTES);
          return {
            pointsA: storageBuffer(points.byteLength, { copySource: true, initial: points }),
            pointsB: storageBuffer(points.byteLength, { copySource: true }),
            bandVelocityA: bandVec2,
            bandVelocityB: bandVec2,
            fineVelocityA: fineVec2,
            fineVelocityB: fineVec2,
            seeds: bandScalar,
            nearestA: bandScalar,
            nearestB: bandScalar,
            carrier: fineVec2,
            background: fineVec2,
            returned: fineVec2,
            fixed: fineVec2,
            dyeA: fineScalar,
            dyeB: fineScalar,
            dyeCarried: fineScalar,
            dyeReturned: fineScalar,
            snapshots: storageBuffer(BAND_FRAMES * fineCells * BAND_SCALAR_BYTES),
            reachedA: fineScalar,
            reachedB: fineScalar,
            strokes: BAND_STROKES_TEXTURE,
          };
        }),
        levels: keyed((_key, { size }: { readonly size: readonly [number, number] }) => {
          const cells = storageBuffer(size[0] * size[1] * BAND_VEC2_BYTES);
          return {
            uniform: uniformBuffer(BAND_PRESSURE_LEVEL_UNIFORMS.size),
            cellsA: cells,
            cellsB: cells,
          };
        }),
        jumps: keyed(() => ({ grid: uniformBuffer(BAND_GRID_UNIFORMS.size) })),
        floods: keyed(() => ({ flood: uniformBuffer(BAND_FLOOD_UNIFORMS.size) })),
        stages: keyed(() => ({
          grid: uniformBuffer(BAND_GRID_UNIFORMS.size),
          kept: uniformBuffer(BAND_KEPT_UNIFORMS.size),
        })),
      },
    }),
  );
}
