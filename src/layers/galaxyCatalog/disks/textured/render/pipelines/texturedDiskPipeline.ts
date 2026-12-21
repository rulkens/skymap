import VERTEX from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/vertex.wesl?static';
import FRAGMENT from '../../../../../../services/gpu/shaders/galaxyCatalog/texturedDisks/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { TexturedDiskPipelineOptions } from '../../@types/TexturedDiskPipelineOptions';
import { ADDITIVE_BLEND } from '../../../../../../services/gpu/lib/blendStates';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { QUAD_INSTANCE_BUFFER } from '../../../quad/render/layouts/quadInstanceVertexLayout';
import { TEXTURED_DISK_LAYOUT } from '../layouts/texturedDiskLayout';

/** Additive, not premultiplied OVER: the cutouts' dark sky must add nothing, not fade the edges to black. */
export function texturedDiskPipeline(opts: TexturedDiskPipelineOptions): RenderPipelineSpec {
  return {
    label: 'disk-pipeline',
    // The impostor pipelines have no groups between, so focus sits at the first free slot.
    layout: [TEXTURED_DISK_LAYOUT, FOCUS_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [QUAD_INSTANCE_BUFFER] },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format: opts.targetFormat, blend: ADDITIVE_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
