/**
 * sampledTrailRenderer: the trails of bodies on sampled tracks as screen-space quads in the
 * depthless HDR accumulation, under the same occlusion as the orbit trails
 * (lib/trailOcclusion.wesl owns group 0 bindings 0-1; ours is binding 2). One instance is one
 * segment, read as two endpoint records from the SAME vertex buffer bound twice, the second a
 * vertex later. Every piece of every body shares that buffer; each draw takes its own dynamic
 * uniform slot and head record, so two draws in one frame never share a pending write.
 */

import { storageBuffer } from '../../../resources/storageBuffer';
import type { SampledTrailRenderer } from '../@types/SampledTrailRenderer';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import VERTEX from '../../../shaders/bodies/sampledTrail/vertex.wesl?static';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { SAMPLED_TRAIL_MAX_DRAWS } from '../data/sampledTrailMaxDraws.constants';
import { SAMPLED_TRAIL_INITIAL_VERTICES } from '../data/sampledTrailInitialVertices.constants';
import { SAMPLED_TRAIL_SLOT_STRIDE } from '../data/sampledTrailSlotStride.constants';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from './layouts/sampledTrailVertexLayout';
import { TRAIL_OCCLUSION_UNIFORMS } from './uniforms/trailOcclusionUniforms';
import { sampledTrailPipeline } from './pipelines/sampledTrailPipeline';

export function createSampledTrailRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): SampledTrailRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'sampledTrails',
      pipelines: { trails: sampledTrailPipeline({ targetFormat }) },
      resources: {
        occluders: uniformBuffer(TRAIL_OCCLUSION_UNIFORMS.size),
        slots: uniformBuffer(SAMPLED_TRAIL_SLOT_STRIDE * SAMPLED_TRAIL_MAX_DRAWS),
        geometry: storageBuffer({
          resizable: true,
          initialBytes: SAMPLED_TRAIL_INITIAL_VERTICES * SAMPLED_TRAIL_VERTEX_LAYOUT[0].arrayStride,
          vertex: true,
        }),
        heads: vertexBuffer(
          2 * SAMPLED_TRAIL_VERTEX_LAYOUT[0].arrayStride * SAMPLED_TRAIL_MAX_DRAWS,
        ),
        headHi: scratch({ floats: 6 }),
        headLo: scratch({ floats: 6 }),
        eyeHi: scratch({ floats: 3 }),
        eyeLo: scratch({ floats: 3 }),
        eyeRel: scratch({ bytes: 3 * Float64Array.BYTES_PER_ELEMENT }),
        eyeMpc: scratch({ bytes: 3 * Float64Array.BYTES_PER_ELEMENT }),
        fadeRelKm: scratch({ floats: 3 }),
      },
    }),
  );
}
