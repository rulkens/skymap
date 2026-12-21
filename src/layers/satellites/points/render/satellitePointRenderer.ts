/**
 * satellitePointRenderer: the satellites as screen-sized additive dots in the depthless HDR
 * accumulation, under the trails' occlusion (lib/trailOcclusion.wesl owns group 0 bindings 0-1;
 * ours are 2, the uniforms, and 3, the profile table). One instance = one satellite: its TEME
 * state at the last sweep, packed densely from the valid objects (`uploadSatelliteSweep`), so a
 * decayed object costs no vertex work. The pick (`satellitePickRenderer`) reads the same instances.
 */

import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import type { SatellitePointPipelineOptions } from '../@types/SatellitePointPipelineOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { registry } from '../../../../services/gpu/resources/registry';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../services/gpu/renderers/bodies/data/trailOcclusionUniforms';
import { SATELLITE_PROFILE_CAPACITY } from '../data/satelliteProfileCapacity';
import { SATELLITE_PROFILE_LAYOUT } from '../data/satelliteProfileLayout';
import { SATELLITE_UNIFORM_LAYOUT } from '../data/satelliteUniformLayout';
import { satellitePointPipeline } from './pipelines/satellitePointPipeline';

export function createSatellitePointRenderer(
  device: GPUDevice,
  opts: SatellitePointPipelineOptions,
): SatellitePointRenderer {
  const profileBytes = SATELLITE_PROFILE_CAPACITY * SATELLITE_PROFILE_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'satellite-points',
      specs: { dots: satellitePointPipeline(opts) },
      resources: {
        uniforms: uniformBuffer('satellite-points-uniform', SATELLITE_UNIFORM_LAYOUT.size),
        occluders: uniformBuffer(
          'satellite-points-occluder-uniform',
          TRAIL_OCCLUSION_UNIFORMS.size,
        ),
        profiles: uniformBuffer('satellite-points-profiles', profileBytes),
        scratch: scratch(
          'satellite-points-scratch',
          () => new Float32Array(SATELLITE_UNIFORM_LAYOUT.size / 4),
        ),
        profileScratch: scratch(
          'satellite-points-profile-scratch',
          () => new Float32Array(profileBytes / 4),
        ),
        instances: registry<string, GPUBuffer>('satellite-points-instances'),
      },
    }),
  );
}
