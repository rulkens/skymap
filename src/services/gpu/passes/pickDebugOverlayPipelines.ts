/**
 * pickDebugOverlayPipelines — the pick overlay's pipeline as data.
 */

import vsCode from '../shaders/pickDebugOverlay/vertex.wesl?static';
import fsCode from '../shaders/pickDebugOverlay/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import type { ShaderSource } from '../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { PREMULTIPLIED_OVER_BLEND } from '../lib/blendStates';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

const VERTEX: ShaderSource = { label: 'pickDebugOverlay.vertex', code: vsCode };
const FRAGMENT: ShaderSource = { label: 'pickDebugOverlay.fragment', code: fsCode };

export const PICK_DEBUG_OVERLAY_LAYOUT = bindGroupLayoutSpec('pickDebugOverlay-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    // 'uint' matches the r32uint pick texture; float or sint fail validation at bind.
    texture: { sampleType: 'uint' },
  },
  bufferEntry(1, GPUShaderStage.FRAGMENT, 'uniform'),
]);

export function pickDebugOverlayPipeline(swapChainFormat: GPUTextureFormat): RenderPipelineSpec {
  return {
    label: 'pickDebugOverlay-pipeline',
    layout: [PICK_DEBUG_OVERLAY_LAYOUT],
    vertex: { module: VERTEX, entryPoint: 'vs' },
    fragment: {
      module: FRAGMENT,
      entryPoint: 'fs',
      // Premultiplied OVER: the fragment emits (col * alpha, alpha), and alpha 0
      // background pixels leave the scene untouched.
      targets: [{ format: swapChainFormat, blend: PREMULTIPLIED_OVER_BLEND }],
    },
    primitive: { topology: 'triangle-list' },
  };
}
