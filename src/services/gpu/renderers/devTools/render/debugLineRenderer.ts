import type { DebugLineRenderer } from '../@types/DebugLineRenderer';
import { CAMERA_UNIFORM_BYTES } from '../../../lib/cameraUniforms';
import { DEBUG_LINE_INSTANCE_LAYOUT } from '../../../lib/debugLineInstanceLayout';
import { UNIT_QUAD_STRIP_CORNERS } from '../../../lib/unitQuad';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { scratch } from '../../../resources/scratch';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { vertexBuffer } from '../../../resources/vertexBuffer';
import { DEBUG_LINE_CHUNK_LINES } from '../data/debugLineChunkLines.constants';
import { DEBUG_LINE_MAX_LINES } from '../data/debugLineMaxLines.constants';
import { debugLinePipeline } from './pipelines/debugLinePipeline';

/**
 * debugLineRenderer: world segments as screen-aligned quads over the 80-byte CameraUniforms
 * prefix, premultiplied OVER (`shaders/debugLines/`). The clip-path inspector hands over the
 * whole speed-coloured route each frame, so `DebugLine` carries no id or fade and nothing
 * here reconciles.
 */
export function createDebugLineRenderer(
  device: GPUDevice,
  targetFormat: GPUTextureFormat,
): DebugLineRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'debugLines',
      pipelines: { lines: debugLinePipeline({ targetFormat }) },
      resources: {
        uniforms: uniformBuffer('debug-line-uniforms', CAMERA_UNIFORM_BYTES),
        corners: vertexBuffer(
          'debug-line-corners',
          UNIT_QUAD_STRIP_CORNERS.byteLength,
          UNIT_QUAD_STRIP_CORNERS,
        ),
        chunk: scratch('debug-line-chunk', {
          floats: DEBUG_LINE_CHUNK_LINES * (DEBUG_LINE_INSTANCE_LAYOUT.arrayStride / 4),
        }),
        instances: vertexBuffer(
          'debug-line-instances',
          DEBUG_LINE_MAX_LINES * DEBUG_LINE_INSTANCE_LAYOUT.arrayStride,
        ),
      },
    }),
  );
}
