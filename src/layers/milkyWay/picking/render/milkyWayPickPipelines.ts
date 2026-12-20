/** The pick billboard's layouts and pipeline as data; the depth convention varies with the slab. */
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';
import { FADE_UNIFORMS_LAYOUT } from '../../../../services/gpu/bindGroupLayouts/fadeUniforms';

import vsCode from '../../../../services/gpu/shaders/milkyWay/pick/vertex.wesl?static';
import pickFsCode from '../../../../services/gpu/shaders/milkyWay/pick/pick.wesl?static';

const PICK_VS: ShaderSource = { label: 'milkyWayPick.vertex', code: vsCode };
const PICK_FS: ShaderSource = { label: 'milkyWayPick.pick', code: pickFsCode };

/** @group(0) CameraUniforms — same single-uniform shape the points pick pipeline declares. */
export const MILKY_WAY_PICK_CAMERA_LAYOUT = bindGroupLayoutSpec('milky-way-pick-camera-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT,
    buffer: { type: 'uniform' },
  },
]);

/** @group(2) MilkyWayPickUniforms — read by the vertex stage. */
export const MILKY_WAY_PICK_SOURCE_LAYOUT = bindGroupLayoutSpec('milky-way-pick-source-bgl', [
  { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
]);

/**
 * EXPLICIT layout, never `layout: 'auto'`: auto-derived layouts are
 * pipeline-specific identities, so a bind group built against one pipeline
 * is invalid on another. @group(1) lists the shared `FADE_UNIFORMS_LAYOUT` so
 * whatever fade group a prior pass left bound at slot 1 stays
 * layout-compatible through our `setPipeline`.
 */
export function milkyWayPickPipeline(reversedZ: boolean): RenderPipelineSpec {
  return {
    label: 'milky-way-pick-pipeline',
    layout: [MILKY_WAY_PICK_CAMERA_LAYOUT, FADE_UNIFORMS_LAYOUT, MILKY_WAY_PICK_SOURCE_LAYOUT],
    // No vertex buffers — the six corners come from quadCorner(vi) and
    // the world centre + identity ride in the @group(2) uniform.
    vertex: { module: PICK_VS, entryPoint: 'vs' },
    fragment: {
      module: PICK_FS,
      entryPoint: 'fsPick',
      // r32uint pick texture; no blend (integer formats can't blend).
      targets: [{ format: 'r32uint' }],
    },
    primitive: { topology: 'triangle-list' },
    // depth32float matches the NEAR0 pick target's depth attachment
    // (NEAR0_DEPTH_FORMAT in pickProgram.ts; a mismatch is a validation
    // error). Cross-slab occlusion is resolved by the pick program's CPU
    // fold, not this attachment.
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
