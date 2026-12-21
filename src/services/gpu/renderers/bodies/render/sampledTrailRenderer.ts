/**
 * sampledTrailRenderer: the trails of bodies on sampled tracks as screen-space quads in the
 * depthless HDR accumulation, under the same occlusion as the orbit trails
 * (lib/trailOcclusion.wesl owns group 0 bindings 0-1; ours is binding 2). One instance is one
 * segment, read as two endpoint records from the SAME vertex buffer bound twice, the second a
 * vertex later. Every piece of every body shares that buffer; each draw takes its own dynamic
 * uniform slot and head record, so two draws in one frame never share a pending write.
 */

import type { SampledTrailRenderer } from '../@types/SampledTrailRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import VERTEX from '../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { bufferSlot } from '../../../resources/bufferSlot';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { SAMPLED_TRAIL_MAX_DRAWS } from '../data/sampledTrailMaxDraws';
import { SAMPLED_TRAIL_INITIAL_VERTICES } from '../data/sampledTrailInitialVertices';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../data/sampledTrailSlotStride';
import { SAMPLED_TRAIL_VERTEX_STRIDE } from '../data/sampledTrailVertexStride';
import { TRAIL_OCCLUSION_UNIFORMS } from '../data/trailOcclusionUniforms';
import { sampledTrailPipeline } from './pipelines/sampledTrailPipeline';

export function createSampledTrailRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): SampledTrailRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'sampledTrails',
      specs: { trails: sampledTrailPipeline({ targetFormat }) },
      resources: {
        occluders: uniformBuffer('sampled-trail-occluder-uniform', TRAIL_OCCLUSION_UNIFORMS.size),
        slots: uniformBuffer(
          'sampled-trail-uniform',
          SAMPLED_TRAIL_SLOT_STRIDE * SAMPLED_TRAIL_MAX_DRAWS,
        ),
        geometry: bufferSlot(
          'sampled-trail-vbo',
          GPUBufferUsage.STORAGE | GPUBufferUsage.VERTEX,
          SAMPLED_TRAIL_INITIAL_VERTICES * SAMPLED_TRAIL_VERTEX_STRIDE,
        ),
        heads: vertexBuffer(
          'sampled-trail-head-vbo',
          2 * SAMPLED_TRAIL_VERTEX_STRIDE * SAMPLED_TRAIL_MAX_DRAWS,
        ),
        uniformScratch: scratch('sampled-trail-uniform-scratch', {
          floats: VERTEX.structs.TrailUniforms.uniform.size / 4,
        }),
        headScratch: scratch('sampled-trail-head-scratch', {
          floats: (2 * SAMPLED_TRAIL_VERTEX_STRIDE) / 4,
        }),
        eyeHiLo: scratch('sampled-trail-eye-hilo', { floats: 6 }),
        eyeRel: scratch('sampled-trail-eye-rel', { bytes: 3 * Float64Array.BYTES_PER_ELEMENT }),
        eyeMpc: scratch('sampled-trail-eye-mpc', { bytes: 3 * Float64Array.BYTES_PER_ELEMENT }),
        fadeRelKm: scratch('sampled-trail-fade-rel-km', { floats: 3 }),
      },
    }),
  );
}
