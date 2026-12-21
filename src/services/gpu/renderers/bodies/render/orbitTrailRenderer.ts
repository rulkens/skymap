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
import type { OrbitTrailColumnSpecs } from '../@types/OrbitTrailColumnSpecs';
import { ORBIT_TRAIL_INITIAL_TRAILS } from '../data/orbitTrailInitialTrails.constants';
import { keyed } from '../../../resources/keyed';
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
        instances: storageBuffer({
          resizable: true,
          initialBytes: ORBIT_TRAIL_INITIAL_TRAILS * ORBIT_TRAIL_VERTEX_LAYOUT[0].arrayStride,
          vertex: true,
        }),
        columns: keyed(
          (key, rows: number): OrbitTrailColumnSpecs => ({
            ginv0: scratch({ floats: rows * 4 }),
            ginv1: scratch({ floats: rows * 4 }),
            ginv2: scratch({ floats: rows * 4 }),
            params: scratch({ floats: rows * 4 }),
            phase: scratch({ floats: rows * 4 }),
            cc: scratch({ floats: rows * 4 }),
            ac: scratch({ floats: rows * 4 }),
            bc: scratch({ floats: rows * 4 }),
            arc: scratch({ floats: rows * 2 }),
            occCentre: scratch({ floats: rows * 4 }),
            occMajor: scratch({ floats: rows * 4 }),
            occMinor: scratch({ floats: rows * 4 }),
          }),
        ),
      },
    }),
  );
}
