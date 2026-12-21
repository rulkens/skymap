/**
 * orbitTrailRenderer: Keplerian orbit trails as screen-space conics in the depthless HDR
 * accumulation (spec 2026-07-11 §6, ribbon impostor spec 2026-07-31). The CPU clips every orbit
 * to its in-front-of-camera arc, so one pipeline suffices; every per-orbit quantity rides the
 * instance record. Each caller that draws within one frame needs its own instance: the instance
 * buffer and the columns are rewritten on every draw.
 */

import { storageBuffer } from '../../../resources/storageBuffer';
import type { OrbitTrailRenderer } from '../@types/OrbitTrailRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { MAX_ORBIT_TRAILS } from '../data/maxOrbitTrails.constants';
import { ORBIT_TRAIL_VERTEX_LAYOUT } from './layouts/orbitTrailVertexLayout';
import { scratch } from '../../../resources/scratch';
import { TRAIL_OCCLUSION_UNIFORMS } from './uniforms/trailOcclusionUniforms';
import { orbitTrailPipeline } from './pipelines/orbitTrailPipeline';

export function createOrbitTrailRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): OrbitTrailRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'orbitTrails',
      pipelines: { ribbon: orbitTrailPipeline({ targetFormat }) },
      resources: {
        occluders: uniformBuffer(TRAIL_OCCLUSION_UNIFORMS.size),
        instances: storageBuffer(MAX_ORBIT_TRAILS * ORBIT_TRAIL_VERTEX_LAYOUT[0].arrayStride, {
          vertex: true,
        }),
        ginv0: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        ginv1: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        ginv2: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        params: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        phase: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        cc: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        ac: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        bc: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        arc: scratch({ floats: MAX_ORBIT_TRAILS * 2 }),
        occCentre: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        occMajor: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
        occMinor: scratch({ floats: MAX_ORBIT_TRAILS * 4 }),
      },
    }),
  );
}
