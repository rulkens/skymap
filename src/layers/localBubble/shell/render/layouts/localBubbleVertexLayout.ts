import { vertexLayoutOf } from '../../../../../../packages/shared/src/services/gpu/pipelines/vertexLayoutOf';
import SHELL from '../../../../../services/gpu/shaders/localBubble/shell.wesl?static';

/**
 * Position and normal buffers per mesh dtype. The shader reads `vec4<f32>` either way; an f16
 * file's raw half-floats are widened by the GPU at fetch, which WGSL cannot say.
 */
export const LOCAL_BUBBLE_VERTEX_LAYOUTS = {
  f16: [
    vertexLayoutOf(SHELL, 'vs', {
      stepMode: 'vertex',
      fields: ['position'],
      overrides: { position: 'float16x4' },
    }),
    vertexLayoutOf(SHELL, 'vs', {
      stepMode: 'vertex',
      fields: ['normal'],
      overrides: { normal: 'float16x4' },
    }),
  ],
  f32: [
    vertexLayoutOf(SHELL, 'vs', { stepMode: 'vertex', fields: ['position'] }),
    vertexLayoutOf(SHELL, 'vs', { stepMode: 'vertex', fields: ['normal'] }),
  ],
} as const;
