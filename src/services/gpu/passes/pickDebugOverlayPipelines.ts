/**
 * pickDebugOverlayPipelines — the pick overlay's pipeline as data.
 */

import { specFamily } from '../../../../packages/shared/src/services/gpu/pipelines/specFamily';
import VERTEX from '../shaders/pickDebugOverlay/vertex.wesl?static';
import FRAGMENT from '../shaders/pickDebugOverlay/fragment.wesl?static';
import type { RenderPipelineSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/RenderPipelineSpec';
import { bindGroupLayoutSpec } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { PREMULTIPLIED_OVER_BLEND } from '../lib/blendStates';
import { bufferEntry } from '../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

export const PICK_DEBUG_OVERLAY_LAYOUT = bindGroupLayoutSpec('pickDebugOverlay-bgl', [
  {
    binding: 0,
    visibility: GPUShaderStage.FRAGMENT,
    // 'uint' matches the r32uint pick texture; float or sint fail validation at bind.
    texture: { sampleType: 'uint' },
  },
  bufferEntry(1, GPUShaderStage.FRAGMENT, 'uniform'),
]);

export const pickDebugOverlayPipeline = specFamily(
  (swapChainFormat: GPUTextureFormat): RenderPipelineSpec => {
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
  },
);
