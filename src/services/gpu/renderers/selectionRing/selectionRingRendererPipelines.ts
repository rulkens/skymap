import vsCode from '../../shaders/selectionRing/vertex.wesl?static';
import fsCode from '../../shaders/selectionRing/fragment.wesl?static';
import fsOccludeCode from '../../shaders/selectionRing/fragmentOcclude.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { PREMULTIPLIED_OVER_BLEND } from '../../lib/blendStates';
import { OCCLUSION_COVERAGE_LAYOUT } from '../labels/occlusionCoverageGroup';
import { bufferEntry } from '../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'selectionRing.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'selectionRing.fragment', code: fsCode };
const FRAGMENT_OCCLUDE: ShaderSource = {
  label: 'selectionRing.fragmentOcclude',
  code: fsOccludeCode,
};

export const SELECTION_RING_LAYOUT = bindGroupLayoutSpec('selection-ring-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX, 'uniform'),
  bufferEntry(1, GPUShaderStage.VERTEX, 'uniform'),
]);

// Both pipelines draw the identical geometry into the identical target; only the
// fragment entry and the group(1) coverage binding differ.
export function selectionRingPipeline(format: GPUTextureFormat): RenderPipelineSpec {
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
}

export function selectionRingOcclusionPipeline(format: GPUTextureFormat): RenderPipelineSpec {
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
}
