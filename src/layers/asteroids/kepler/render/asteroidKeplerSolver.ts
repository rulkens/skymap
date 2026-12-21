/**
 * asteroidKeplerSolver: the catalog's per-row basis, uploaded once (`uploadAsteroidRows`), then
 * each frame the Layer draws, a compute (`dispatchAsteroidKepler`) solves Kepler for every row,
 * culls it, and lists the dots that show into `visible`, counted into the indirect `draws` the dot
 * and pick draws read. The per-dot photometry runs here once per row, not in each of a dot's
 * vertices. dt is split on the CPU in f64 into whole and fractional days.
 */

import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import type { AsteroidKeplerSolver } from '../@types/AsteroidKeplerSolver';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { KEPLER_UNIFORM_LAYOUT } from './uniforms/keplerUniforms';
import { ASTEROID_KEPLER_PIPELINE } from './pipelines/asteroidKeplerPipeline';

export function createAsteroidKeplerSolver(device: GPUDevice): AsteroidKeplerSolver {
  return createRenderer(
    device,
    rendererDef({
      label: 'asteroidKepler',
      pipelines: { solve: ASTEROID_KEPLER_PIPELINE },
      resources: {
        uniforms: uniformBuffer(KEPLER_UNIFORM_LAYOUT.size),
        elementsA: storageBuffer({ resizable: true }),
        elementsB: storageBuffer({ resizable: true }),
        extra: storageBuffer({ resizable: true }),
        visible: storageBuffer({ resizable: true }),
        visibleTags: storageBuffer({ resizable: true }),
        draws: storageBuffer({ resizable: true, indirect: true }),
      },
    }),
  );
}
