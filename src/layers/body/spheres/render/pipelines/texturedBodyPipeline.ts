/** texturedBodyPipeline: the lit textured sphere, one pipeline for every body. */

import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TexturedBodyRendererOptions } from '../../@types/TexturedBodyRendererOptions';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import VERTEX from '../../../../../services/gpu/shaders/bodies/texturedBody/vertex.wesl?static';
import FRAGMENT from '../../../../../services/gpu/shaders/bodies/texturedBody/fragment.wesl?static';
import { TEXTURED_BODY_LAYOUT } from '../layouts/texturedBodyLayout';
import { TEXTURED_BODY_VERTEX_LAYOUT } from '../layouts/texturedBodyVertexLayout';

export function texturedBodyPipeline(opts: TexturedBodyRendererOptions): RenderPipelineSpec {
  return {
    label: 'texturedBody-pipeline',
    layout: [TEXTURED_BODY_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: TEXTURED_BODY_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      constants: opts.horizonConstants,
      targets: [{ format: opts.targetFormat }],
    },
    primitive: {
      topology: 'triangle-list',
      frontFace: 'ccw', // outward-facing (matches uvSphereMesh winding)
      // Keep the FAR hemisphere: front faces vanish once the camera crosses inside the 5%
      // shell (a legal close approach), taking the body with them.
      cullMode: 'front',
    },
    depthStencil: {
      format: opts.depthFormat,
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
