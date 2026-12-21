/**
 * satellitePickRenderer: the satellite instances stamped wider than the dot into the overlay pick
 * target (r32uint), so a dot can be clicked. It borrows the dots' instance buffer and profile
 * table through `drawSatellitePick`'s `points` argument and keeps its own uniform and occluder
 * buffers, so a pick never rewrites what the frame drew with.
 */

import type { SatellitePickRenderer } from '../@types/SatellitePickRenderer';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../services/gpu/renderers/bodies/data/trailOcclusionUniforms';
import { SATELLITE_UNIFORM_LAYOUT } from '../data/satelliteUniformLayout';
import { SATELLITE_PICK_PIPELINE } from './pipelines/satellitePickPipeline';

export function createSatellitePickRenderer(device: GPUDevice): SatellitePickRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'satellite-points-pick',
      specs: { pick: SATELLITE_PICK_PIPELINE },
      resources: {
        uniforms: uniformBuffer('satellite-points-pick-uniform', SATELLITE_UNIFORM_LAYOUT.size),
        occluders: uniformBuffer(
          'satellite-points-pick-occluder-uniform',
          TRAIL_OCCLUSION_UNIFORMS.size,
        ),
        scratch: scratch(
          'satellite-points-pick-scratch',
          () => new Float32Array(SATELLITE_UNIFORM_LAYOUT.size / 4),
        ),
      },
    }),
  );
}
