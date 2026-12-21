import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../../shaders/letterbox/vertex.wesl?static';
import FRAGMENT from '../../shaders/letterbox/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';

export const letterboxPipeline = specFamily(
  (targetFormat: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'letterbox-pipeline',
      layout: [],
      vertex: { module: VERTEX, entryPoint: 'vs' },
      fragment: { module: FRAGMENT, entryPoint: 'fs', targets: [{ format: targetFormat }] },
      primitive: { topology: 'triangle-list' },
    };
  },
);
