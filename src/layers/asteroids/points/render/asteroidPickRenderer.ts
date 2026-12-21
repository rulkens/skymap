/**
 * asteroidPickRenderer: the dots stamped wider into the overlay pick target. It has its own uniform
 * and occluder buffers, so a pick never rewrites what the frame's dots drew with; the rows it reads
 * are the solver's, handed to `drawAsteroidPick`.
 */

import type { AsteroidPickRenderer } from '../@types/AsteroidPickRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../services/gpu/renderers/bodies/data/trailOcclusionUniforms';
import { ASTEROID_UNIFORM_LAYOUT } from '../data/asteroidUniformLayout';
import { ASTEROID_PICK_PIPELINE } from './pipelines/asteroidPickPipeline';

export function createAsteroidPickRenderer(device: GPUDevice): AsteroidPickRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'asteroid-points-pick',
      specs: { pick: ASTEROID_PICK_PIPELINE },
      resources: {
        uniforms: uniformBuffer('asteroid-points-pick-uniform', ASTEROID_UNIFORM_LAYOUT.size),
        occluders: uniformBuffer(
          'asteroid-points-pick-occluder-uniform',
          TRAIL_OCCLUSION_UNIFORMS.size,
        ),
        scratch: scratch(
          'asteroid-points-pick-scratch',
          () => new Float32Array(ASTEROID_UNIFORM_LAYOUT.size / 4),
        ),
      },
    }),
  );
}
