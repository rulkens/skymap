import type { DebugLineRenderer } from '../@types/DebugLineRenderer';
import VERTEX from '../../../shaders/debugLines/vertex.wesl?static';
import { DEBUG_LINE_VERTEX_LAYOUT } from '../../../lib/debugLineVertexLayout';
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
        uniforms: uniformBuffer(VERTEX.structs.CameraOnlyUniforms.uniform.size),
        corners: vertexBuffer(UNIT_QUAD_STRIP_CORNERS.byteLength, UNIT_QUAD_STRIP_CORNERS),
        fromAndWidth: scratch({ floats: DEBUG_LINE_CHUNK_LINES * 4 }),
        to: scratch({ floats: DEBUG_LINE_CHUNK_LINES * 3 }),
        color: scratch({ floats: DEBUG_LINE_CHUNK_LINES * 4 }),
        instances: vertexBuffer(DEBUG_LINE_MAX_LINES * DEBUG_LINE_VERTEX_LAYOUT[1].arrayStride),
      },
    }),
  );
}
