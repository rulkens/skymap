/**
 * asteroidPointRenderer: the asteroids as screen-sized additive dots in the depthless HDR
 * accumulation, under the trails' occlusion (lib/trailOcclusion.wesl owns group 0 bindings 0-1; ours
 * are 2, the uniforms, 3-4, the solver's kept list and its tags, and 5-6, its element rows). The
 * draw is indirect over that list, so the pick (`asteroidPickRenderer`) culls exactly as the dots do.
 */

import type { AsteroidPointRenderer } from '../@types/AsteroidPointRenderer';
import type { AsteroidPointPipelineOptions } from '../@types/AsteroidPointPipelineOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../services/gpu/renderers/bodies/data/trailOcclusionUniforms';
import { ASTEROID_UNIFORM_LAYOUT } from '../data/asteroidUniformLayout';
import { asteroidPointPipeline } from './pipelines/asteroidPointPipeline';

export function createAsteroidPointRenderer(
  device: GPUDevice,
  opts: AsteroidPointPipelineOptions,
): AsteroidPointRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'asteroid-points',
      specs: { dots: asteroidPointPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('asteroid-points-uniform', ASTEROID_UNIFORM_LAYOUT.size),
        occluders: uniformBuffer('asteroid-points-occluder-uniform', TRAIL_OCCLUSION_UNIFORMS.size),
        scratch: scratch(
          'asteroid-points-scratch',
          () => new Float32Array(ASTEROID_UNIFORM_LAYOUT.size / 4),
        ),
      },
    }),
  );
}
