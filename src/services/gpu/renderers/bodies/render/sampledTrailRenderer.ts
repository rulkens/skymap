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
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { growableBuffer } from '../../../resources/growableBuffer';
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
        geometry: growableBuffer(
          'sampled-trail-vbo',
          SAMPLED_TRAIL_INITIAL_VERTICES * SAMPLED_TRAIL_VERTEX_STRIDE,
          GPUBufferUsage.VERTEX,
        ),
        heads: vertexBuffer(
          'sampled-trail-head-vbo',
          2 * SAMPLED_TRAIL_VERTEX_STRIDE * SAMPLED_TRAIL_MAX_DRAWS,
        ),
      },
    }),
  );
}
