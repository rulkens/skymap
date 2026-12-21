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
import { dynamicBuffer } from '../../../../services/gpu/resources/dynamicBuffer';
import { scratch } from '../../../../services/gpu/resources/scratch';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import { LOCAL_BUBBLE_UNIFORM_BYTES } from '../data/localBubbleUniforms';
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
        uniforms: uniformBuffer('local-bubble-uniforms-buffer', LOCAL_BUBBLE_UNIFORM_BYTES),
        scratch: scratch(
          'local-bubble-scratch',
          () => new Float32Array(LOCAL_BUBBLE_UNIFORM_BYTES / 4),
        ),
        positions: dynamicBuffer('local-bubble-position-buffer', GPUBufferUsage.VERTEX),
        normals: dynamicBuffer('local-bubble-normal-buffer', GPUBufferUsage.VERTEX),
        indices: dynamicBuffer('local-bubble-index-buffer', GPUBufferUsage.INDEX),
      },
    }),
  );
}
