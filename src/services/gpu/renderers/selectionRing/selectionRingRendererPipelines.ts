import { specFamily } from '../../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../../shaders/selectionRing/vertex.wesl?static';
import FRAGMENT from '../../shaders/selectionRing/fragment.wesl?static';
import FRAGMENT_OCCLUDE from '../../shaders/selectionRing/fragmentOcclude.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { PREMULTIPLIED_OVER_BLEND } from '../../lib/blendStates';
import { OCCLUSION_COVERAGE_LAYOUT } from '../labels/occlusionCoverageGroup';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const SELECTION_RING_LAYOUT = bindGroupLayoutSpec('selection-ring-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'uniform'),
]);

// Both pipelines draw the identical geometry into the identical target; only the
// fragment entry and the group(1) coverage binding differ.
export const selectionRingPipeline = specFamily((format: GPUTextureFormat): RenderPipelineSpec => {
  return {
    label: 'selection-ring-pipeline',
    layout: [SELECTION_RING_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      targets: [{ format, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
});

export const selectionRingOcclusionPipeline = specFamily(
  (format: GPUTextureFormat): RenderPipelineSpec => {
    return {
      label: 'selection-ring-pipeline-occlude',
      // group 0 = the selection-ring BGL; group 1 = the shared coverage joint.
      layout: [SELECTION_RING_LAYOUT, OCCLUSION_COVERAGE_LAYOUT],
      vertex: { module: VERTEX, entryPoint: 'vs' },
      fragment: {
        module: FRAGMENT_OCCLUDE,
        entryPoint: 'fs',
        targets: [{ format, blend: PREMULTIPLIED_OVER_BLEND }],
      },
      primitive: { topology: 'triangle-list' },
    };
  },
);
