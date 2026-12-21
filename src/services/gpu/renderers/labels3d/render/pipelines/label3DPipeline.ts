/** label3DPipeline: world-geometry text, additive (not premultiplied OVER: see fragment.wesl for the Apple-Silicon HDR coherency landmine) and depthless, like the ZoA band it generalises. */

import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { Label3DPipelineOptions } from '../../@types/Label3DPipelineOptions';
import VERTEX from '../../../../shaders/labels3d/vertex.wesl?static';
import FRAGMENT from '../../../../shaders/labels3d/fragment.wesl?static';
import { ADDITIVE_BLEND } from '../../../../lib/blendStates';
import { LABEL3D_LAYOUT } from '../layouts/label3DLayout';
import { LABEL3D_VERTEX_LAYOUT } from '../layouts/label3DVertexLayout';

export function label3DPipeline(opts: Label3DPipelineOptions): RenderPipelineSpec {
  return {
    label: 'label3d-pipeline',
    layout: [LABEL3D_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: LABEL3D_VERTEX_LAYOUT },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-strip' },
  };
}
