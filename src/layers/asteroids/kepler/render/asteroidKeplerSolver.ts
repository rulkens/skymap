/**
 * asteroidKeplerSolver: the catalog's per-row basis, uploaded once (`uploadAsteroidRows`), then
 * each frame the Layer draws, a compute (`dispatchAsteroidKepler`) solves Kepler for every row,
 * culls it, and lists the dots that show into `visible`, counted into the indirect `draws` the dot
 * and pick draws read. The per-dot photometry runs here once per row, not in each of a dot's
 * vertices. dt is split on the CPU in f64 into whole and fractional days.
 */

import type { AsteroidKeplerSolver } from '../@types/AsteroidKeplerSolver';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { KEPLER_UNIFORM_LAYOUT } from '../data/keplerUniformLayout';
import { ASTEROID_KEPLER_PIPELINE } from './pipelines/asteroidKeplerPipeline';

export function createAsteroidKeplerSolver(device: GPUDevice): AsteroidKeplerSolver {
  return createRenderer(
    device,
    rendererDef({
      label: 'asteroid-kepler',
      specs: { solve: ASTEROID_KEPLER_PIPELINE },
      resources: {
        uniforms: uniformBuffer('asteroid-kepler-uniform', KEPLER_UNIFORM_LAYOUT.size),
        scratch: scratch('asteroid-kepler-scratch', { floats: KEPLER_UNIFORM_LAYOUT.size / 4 }),
        elementsA: bufferSlot('asteroid-elements-a', GPUBufferUsage.STORAGE),
        elementsB: bufferSlot('asteroid-elements-b', GPUBufferUsage.STORAGE),
        extra: bufferSlot('asteroid-extra', GPUBufferUsage.STORAGE),
        visible: bufferSlot('asteroid-visible', GPUBufferUsage.STORAGE),
        visibleTags: bufferSlot('asteroid-visible-tags', GPUBufferUsage.STORAGE),
        draws: bufferSlot('asteroid-draws', GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT),
      },
    }),
  );
}
