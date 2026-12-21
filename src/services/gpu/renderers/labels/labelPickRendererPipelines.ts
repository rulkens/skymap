import pickCode from '../../shaders/labels/pick.wesl?static';
import type { RenderPipelineSpec } from '../../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { resolveDepthCompare } from '../../../../utils/gpu/resolveDepthCompare';

/** Per-instance stride: rectPx (float32x4, 16) + packedId (u32, 4). */
export const LABEL_PICK_INSTANCE_STRIDE = 20;

const PICK: ShaderSource = { label: 'labelPick.pick', code: pickCode };

export const LABEL_PICK_LAYOUT = bindGroupLayoutSpec('label-pick-bgl', [
  { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform' } },
]);

/**
 * `depthFormat` is the pick target's depth attachment format for the slab; `reversedZ` selects
 * BOTH the compare direction and the shader's forced-depth entry point, so the band and the
 * test can never end up pointing at opposite ends.
 */
export function labelPickPipeline(
  depthFormat: GPUTextureFormat,
  reversedZ: boolean,
): RenderPipelineSpec {
  return {
    label: 'label-pick-pipeline',
    layout: [LABEL_PICK_LAYOUT],
    vertex: {
      module: PICK,
      entryPoint: reversedZ ? 'vsReversed' : 'vs',
      buffers: [
        {
          arrayStride: LABEL_PICK_INSTANCE_STRIDE,
          stepMode: 'instance',
          attributes: [
            { shaderLocation: 0, offset: 0, format: 'float32x4' }, // rectPx
            { shaderLocation: 1, offset: 16, format: 'uint32' }, // packedId
          ],
        },
      ],
    },
    // r32uint: integer formats cannot blend; the depth band resolves overlaps.
    fragment: { module: PICK, entryPoint: 'fsPick', targets: [{ format: 'r32uint' }] },
    primitive: { topology: 'triangle-list' },
    depthStencil: {
      format: depthFormat,
      // Writing depth is what makes the label's priority independent of where
      // its layer sits in the registry: a geometry row recorded AFTER this one
      // still loses the pixel to the band already stamped there.
      depthWriteEnabled: true,
      depthCompare: resolveDepthCompare('nearer', reversedZ),
    },
  };
}
