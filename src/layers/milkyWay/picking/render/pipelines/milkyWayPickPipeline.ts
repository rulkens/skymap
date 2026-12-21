import type { RenderPipelineSpec } from '../../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { MilkyWayPickPipelineOptions } from '../../@types/MilkyWayPickPipelineOptions';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import PICK_VS from '../../../../../services/gpu/shaders/milkyWay/pick/vertex.wesl?static';
import PICK_FS from '../../../../../services/gpu/shaders/milkyWay/pick/pick.wesl?static';
import { resolveDepthCompare } from '../../../../../utils/gpu/resolveDepthCompare';
import { MILKY_WAY_PICK_CAMERA_LAYOUT } from '../layouts/milkyWayPickCameraLayout';
import { MILKY_WAY_PICK_SOURCE_LAYOUT } from '../layouts/milkyWayPickSourceLayout';

/**
 * The pick billboard. @group(1) lists the shared `FADE_UNIFORMS_LAYOUT` so whatever fade group a
 * prior pass left bound at slot 1 stays layout-compatible through our `setPipeline`.
 */
export function milkyWayPickPipeline(opts: MilkyWayPickPipelineOptions): RenderPipelineSpec {
  return {
    label: 'milky-way-pick-pipeline',
    layout: [MILKY_WAY_PICK_CAMERA_LAYOUT, FADE_UNIFORMS_LAYOUT, MILKY_WAY_PICK_SOURCE_LAYOUT],
    // No vertex buffers: the six corners come from quadCorner(vi) and the world centre and
    // identity ride in the @group(2) uniform.
    vertex: { module: PICK_VS, entryPoint: 'vs' },
    fragment: {
      module: PICK_FS,
      entryPoint: 'fsPick',
      targets: [{ format: 'r32uint' }], // integer formats cannot blend
    },
    primitive: { topology: 'triangle-list' },
    // depth32float matches the NEAR0 pick target's attachment (NEAR0_DEPTH_FORMAT in
    // pickProgram.ts; a mismatch is a validation error). Cross-slab occlusion is the pick
    // program's CPU fold, not this attachment.
    depthStencil: {
      format: 'depth32float',
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', opts.reversedZ),
    },
  };
}
