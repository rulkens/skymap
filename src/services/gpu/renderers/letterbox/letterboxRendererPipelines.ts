import vsCode from '../../shaders/letterbox/vertex.wesl?static';
import fsCode from '../../shaders/letterbox/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';

const VERTEX: ShaderSource = { label: 'letterbox.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'letterbox.fragment', code: fsCode };

export function letterboxPipeline(targetFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'letterbox-pipeline',
    layout: [],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
    primitive: { topology: 'triangle-list' },
  };
}
