/** proceduralDiskPipelines — the procedural disks' pick pipeline as data (the visual one is the quad factory's). */

import vsCode from '../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/vertex.wesl?static';
import pickFsCode from '../../../../../services/gpu/shaders/galaxyCatalog/proceduralDisks/pickFragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { FOCUS_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/focusUniforms';
import { QUAD_INSTANCE_BUFFER } from '../../quad/render/instancedQuadPipelines';

// The visual pipeline's vertex source, in its own module so no 'auto' layout is shared.
const VERTEX: ShaderSource = { label: 'proceduralDisks.pick.vs', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'proceduralDisks.pick.fs', code: pickFsCode };

/**
 * `@group(0)`: own camera uniform, the visual pipeline's 96-byte shape. VERTEX | FRAGMENT mirrors
 * its `uniformVisibility`; the pick fragment doesn't read it, but the declaration must match what
 * the vertex module declares.
 */
export const PROCEDURAL_PICK_CAMERA_LAYOUT = bindGroupLayoutSpec(
  'proceduralDisks-pick-camera-bgl',
  [
    {
      binding: 0,
      visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
      buffer: { type: 'uniform' },
    },
  ],
);

export function proceduralPickPipeline(reversedZ: boolean): RenderPipelineSpec {
  return {
    label: 'proceduralDisks-pick-pipeline',
    layout: [PROCEDURAL_PICK_CAMERA_LAYOUT, FOCUS_UNIFORMS_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs', buffers: [QUAD_INSTANCE_BUFFER] },
    fragment: {
      module: FRAGMENT,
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
}
