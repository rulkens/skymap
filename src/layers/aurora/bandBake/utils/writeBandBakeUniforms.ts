import type { Resourced } from '../../../../@types/rendering/Resourced';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import type { BandSeed } from '../../band/@types/BandSeed';
import {
  BAND_CELL_KM,
  BAND_DYE_REACH_TEXELS,
  BAND_FINE_CELLS,
  BAND_FRAMES,
} from '../../band/data/auroraBand.constants';
import { vortexRows } from '../../band/utils/vortexRows';
import type { BandBakeDef } from '../@types/BandBakeDef';
import type { BandBakeRun } from '../@types/BandBakeRun';
import type { BandGrid } from '../@types/BandGrid';
import {
  BAND_FINE_SIZE,
  BAND_REACH_CELLS,
  BAND_SIZE,
  CORE_CELLS,
  CORE_SHARE,
  SHEAR_CELLS,
  SHEET_REACH_CELLS,
  SHEET_SHEAR_CELLS,
} from '../data/bandBake.constants';
import { BAND_FINE_UNIFORMS } from '../render/uniforms/fineUniforms';
import { BAND_FLOOD_UNIFORMS } from '../render/uniforms/floodUniforms';
import { BAND_FLOW_UNIFORMS } from '../render/uniforms/flowUniforms';
import { BAND_GRID_UNIFORMS } from '../render/uniforms/gridUniforms';
import { BAND_KEPT_UNIFORMS } from '../render/uniforms/keptUniforms';
import { BAND_PRESSURE_LEVEL_UNIFORMS } from '../render/uniforms/pressureLevelUniforms';
import { BAND_RASTER_UNIFORMS } from '../render/uniforms/rasterUniforms';
import { BAND_REACH_UNIFORMS } from '../render/uniforms/reachUniforms';
import { floodJumps } from './floodJumps';

/** Every uniform one bake reads, written once ahead of its first submit. */
export function writeBandBakeUniforms(
  { device, resources }: Resourced<BandBakeDef>,
  run: BandBakeRun,
  seed: BandSeed,
  pleatKm: number,
): void {
  const flow = (grid: BandGrid, vortices: Float32Array): void => {
    writeUniformBuffer(device, grid.flow, BAND_FLOW_UNIFORMS, {
      size: grid.size,
      vortexCount: vortices.length / 4,
      shearSpeed: seed.shearSpeed,
      shearCells: SHEAR_CELLS,
      vortices: vortexRows(vortices),
    });
    for (const { size, uniform } of grid.levels) {
      writeUniformBuffer(device, uniform, BAND_PRESSURE_LEVEL_UNIFORMS, { size });
    }
  };
  flow(run.band, seed.vortices);
  // The fine fluid has no vortices: it starts from the sheets along the lines.
  flow(run.fine, new Float32Array(0));

  // `index` is a flood's jump or the stage written.
  const grid = (buffer: GPUBuffer, index: number): void =>
    writeUniformBuffer(device, buffer, BAND_GRID_UNIFORMS, {
      size: BAND_SIZE,
      index,
      reachCells: BAND_REACH_CELLS,
      cellKm: BAND_CELL_KM,
      pleatKm,
    });
  floodJumps(BAND_REACH_CELLS).forEach((jump, index) => grid(run.jumpGrids[index]!, jump));
  run.stageGrids.forEach(grid);
  run.kept.forEach((buffer, stage) =>
    writeUniformBuffer(device, buffer, BAND_KEPT_UNIFORMS, { stage }),
  );

  // `bandPace` is the band's steps per fine step.
  const fine = (buffer: GPUBuffer, bandPace: number): void =>
    writeUniformBuffer(device, buffer, BAND_FINE_UNIFORMS, {
      size: BAND_FINE_SIZE,
      backgroundStep: bandPace,
      shearSpeed: seed.fluidShear,
      shearCells: SHEET_SHEAR_CELLS,
      perturbation: seed.fluidPerturbation,
      seed: seed.seed,
      cellKm: BAND_CELL_KM / BAND_FINE_CELLS,
      firstStage: 0.5 / BAND_FRAMES,
    });
  fine(resources.fineRiding, run.bandStepsPerStage / run.stepsPerStage);
  fine(resources.fineLeading, 0);

  writeUniformBuffer(device, resources.reach, BAND_REACH_UNIFORMS, {
    size: BAND_FINE_SIZE,
    stages: BAND_FRAMES,
  });
  floodJumps(BAND_DYE_REACH_TEXELS).forEach((jump, index) =>
    writeUniformBuffer(device, run.floods[index]!, BAND_FLOOD_UNIFORMS, { jump }),
  );

  // The dye's strokes, the shear's, and the thin core's.
  const raster = (buffer: GPUBuffer, shearCells: number, narrowCells: number): void =>
    writeUniformBuffer(device, buffer, BAND_RASTER_UNIFORMS, {
      size: BAND_SIZE,
      shearCells,
      narrowCells,
    });
  raster(resources.dyeRaster, 0, 0);
  raster(resources.shearRaster, SHEET_REACH_CELLS, seed.narrowCells);
  raster(resources.coreRaster, CORE_CELLS, seed.narrowCells / CORE_SHARE ** 2);
}
