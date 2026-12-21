/**
 * orbitTrailRenderer: Keplerian orbit trails as screen-space conics in the depthless HDR
 * accumulation (spec 2026-07-11 §6, ribbon impostor spec 2026-07-31). The CPU clips every orbit
 * to its in-front-of-camera arc, so one pipeline suffices; every per-orbit quantity rides the
 * instance record. Each caller that draws within one frame needs its own instance: the instance
 * buffer is rewritten on every draw, and grows to the batch it is given.
 */

import type { OrbitTrailRenderer } from '../@types/OrbitTrailRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { bufferSlot } from '../../../resources/bufferSlot';
import { ORBIT_TRAIL_INSTANCE_STRIDE } from '../data/orbitTrailInstanceStride.constants';
import { ORBIT_TRAIL_INITIAL_TRAILS } from '../data/orbitTrailInitialTrails.constants';
import { TRAIL_OCCLUSION_UNIFORMS } from '../data/trailOcclusionUniforms.constants';
import { orbitTrailPipeline } from './pipelines/orbitTrailPipeline';

export function createOrbitTrailRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): OrbitTrailRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'orbitTrails',
      specs: { ribbon: orbitTrailPipeline({ targetFormat }) },
      resources: {
        occluders: uniformBuffer('orbit-trail-occluder-uniform', TRAIL_OCCLUSION_UNIFORMS.size),
        instances: bufferSlot(
          'orbit-trail-instance-vbo',
          GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
          ORBIT_TRAIL_INITIAL_TRAILS * ORBIT_TRAIL_INSTANCE_STRIDE,
        ),
      },
    }),
  );
}
