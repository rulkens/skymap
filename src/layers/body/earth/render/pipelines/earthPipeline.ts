/** earthPipeline: Earth's lit-sphere pipeline; `cullMode` is the one variant (a capture face mirrors winding). */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { EarthPipelineOptions } from '../../@types/EarthPipelineOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/earth/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/earth/fragment.wesl?static';
import { EARTH_LAYOUT } from '../layouts/earthLayout';
import { EARTH_VERTEX_LAYOUT } from '../layouts/earthVertexLayout';

export function earthPipeline(opts: EarthPipelineOptions): RenderPipelineSpec {
  return {
    label: `earth-pipeline-cull-${opts.cullMode}`,
    layout: [EARTH_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: EARTH_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: opts.horizonConstants,
      targets: [{ format: opts.targetFormat }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // CCW = outward-facing (matches cubeSphereMesh winding)
      cullMode: opts.cullMode, // 'back' discards inward-facing (inner-surface) triangles
    },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
