/** bodyGlintPipeline: additive, depthless point sprites into the caller's HDR target (it has no depth attachment). */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { BodyGlintPipelineOptions } from '../../@types/BodyGlintPipelineOptions';
import VERTEX from '../../../../shaders/bodies/bodyGlint/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/bodies/bodyGlint/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { BODY_GLINT_LAYOUT } from '../layouts/bodyGlintLayout';
import { BODY_GLINT_VERTEX_LAYOUT } from '../layouts/bodyGlintVertexLayout';

export function bodyGlintPipeline(opts: BodyGlintPipelineOptions): RenderPipelineSpec {
  return {
    label: 'body-glints-pipeline',
    layout: [BODY_GLINT_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: BODY_GLINT_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
