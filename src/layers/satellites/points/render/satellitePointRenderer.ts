/**
 * satellitePointRenderer: the satellites as screen-sized additive dots in the depthless HDR
 * accumulation, under the trails' occlusion (lib/trailOcclusion.wesl owns group 0 bindings 0-1;
 * ours are 2, the uniforms, and 3, the profile table). One instance = one satellite: its TEME
 * state at the last sweep, packed densely from the valid objects (`uploadSatelliteSweep`), so a
 * decayed object costs no vertex work. The pick (`satellitePickRenderer`) reads the same instances.
 */

import { vertexBuffer } from '../../../../services/gpu/resources/vertexBuffer';
import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import type { SatellitePointPipelineOptions } from '../@types/SatellitePointPipelineOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { scratchColumns } from '../../../../services/gpu/resources/scratchColumns';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { TRAIL_OCCLUSION_UNIFORMS } from '../../../../services/gpu/renderers/bodies/render/uniforms/trailOcclusionUniforms';
import { SATELLITE_INSTANCE_COLUMNS } from '../data/satelliteInstanceColumns.constants';
import { SATELLITE_PROFILE_CAPACITY } from '../data/satelliteProfileCapacity';
import { SATELLITE_PROFILE_LAYOUT } from '../data/satelliteProfileLayout.constants';
import { SATELLITE_UNIFORM_LAYOUT } from './uniforms/satelliteUniforms';
import { satellitePointPipeline } from './pipelines/satellitePointPipeline';

export function createSatellitePointRenderer(
  device: GPUDevice,
  opts: SatellitePointPipelineOptions,
): SatellitePointRenderer {
  const profileBytes = SATELLITE_PROFILE_CAPACITY * SATELLITE_PROFILE_LAYOUT.size;
  return createRenderer(
    device,
    rendererDef({
      label: 'satellitePoints',
      pipelines: { dots: satellitePointPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(SATELLITE_UNIFORM_LAYOUT.size),
        occluders: uniformBuffer(TRAIL_OCCLUSION_UNIFORMS.size),
        profiles: uniformBuffer(profileBytes),
        instances: vertexBuffer({ resizable: true }),
        columns: scratchColumns(SATELLITE_INSTANCE_COLUMNS),
      },
    }),
  );
}
