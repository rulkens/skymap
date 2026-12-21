/**
 * localBubbleRenderer: the Local Bubble cavity-wall shell. Two vertex buffers (position and
 * normal, in the format the mesh's own dtype names) plus a u32 index buffer, one additive
 * `drawIndexed`. The mesh arrives with its asset, so the three buffers start empty and
 * `uploadLocalBubbleMesh` fills them; both dtype pipelines are declared up front.
 */

import type { LocalBubbleRenderer } from '../@types/LocalBubbleRenderer';
import type { LocalBubbleRendererOptions } from '../@types/LocalBubbleRendererOptions';
import { createRenderer } from '../../../../services/gpu/createRenderer';
import { rendererDef } from '../../../../services/gpu/rendererDef';
import { bufferSlot } from '../../../../services/gpu/resources/bufferSlot';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { LOCAL_BUBBLE_UNIFORMS } from '../data/localBubbleUniforms';
import { localBubblePipeline } from './pipelines/localBubblePipeline';

export function createLocalBubbleRenderer(
  device: GPUDevice,
  opts: LocalBubbleRendererOptions,
): LocalBubbleRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'localBubble',
      specs: {
        f16: localBubblePipeline({ ...opts, dtype: 'f16' }),
        f32: localBubblePipeline({ ...opts, dtype: 'f32' }),
      },
      resources: {
        uniforms: uniformBuffer('local-bubble-uniforms-buffer', LOCAL_BUBBLE_UNIFORMS.size),
        scratch: scratch('local-bubble-scratch', { floats: LOCAL_BUBBLE_UNIFORMS.size / 4 }),
        positions: bufferSlot('local-bubble-position-buffer', GPUBufferUsage.VERTEX),
        normals: bufferSlot('local-bubble-normal-buffer', GPUBufferUsage.VERTEX),
        indices: bufferSlot('local-bubble-index-buffer', GPUBufferUsage.INDEX),
      },
    }),
  );
}
