/** proceduralDiskPipelines — the procedural disks' shaders, `@group(0)` layouts and pick pipeline as data. */

import PROCEDURAL_DISK_VERTEX from '../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';
import PROCEDURAL_DISK_FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/fragment.wesl?static';
import PICK_FRAGMENT from '../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { QUAD_INSTANCE_BUFFER } from '../../quad/render/instancedQuadPipelines';
import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { specFamily } from '../../../../../../packages/shared/src/services/gpu/pipelines/specFamily';

/** The visual pipeline's layout: no atlas. Tagged VERTEX | FRAGMENT though the fragment doesn't read `u`, so the signature matches the pick layout. */
export const PROCEDURAL_DISK_LAYOUT = bindGroupLayoutSpec('proceduralDisks-bgl', [
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
]);

/**
 * `@group(0)`: own camera uniform, the visual pipeline's 96-byte shape. VERTEX | FRAGMENT mirrors
 * the visual layout; the pick fragment doesn't read it, but the declaration must match what
 * the vertex module declares.
 */
export const PROCEDURAL_PICK_CAMERA_LAYOUT = bindGroupLayoutSpec(
  'proceduralDisks-pick-camera-bgl',
  [bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform')],
);

export const proceduralPickPipeline = specFamily(function proceduralPickPipeline(
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'proceduralDisks-pick-pipeline',
    layout: [PROCEDURAL_PICK_CAMERA_LAYOUT, FOCUS_UNIFORMS_LAYOUT],
    vertex: { module: PROCEDURAL_DISK_VERTEX, entryPoint: 'vs', buffers: [QUAD_INSTANCE_BUFFER] },
    fragment: {
      module: PICK_FRAGMENT,
      entryPoint: 'fsPick',
      // r32uint: no blend — integer formats don't support blending.
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    // Depth test matches the galaxy and ring pick pipelines: front-most
    // wins, depth write enabled. The depth attachment is shared across
    // all pick draws in the same pass encoder.
    depthStencil: {
      format: 'depth24plus',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
});
