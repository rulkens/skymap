import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { DebugLine } from '../../@types/DebugLine';
import type { DebugLineDef } from '../../@types/DebugLineDef';
import VERTEX from '../../../../shaders/debugLines/vertex.wesl?static';
import { DEBUG_LINE_VERTEX_LAYOUT } from '../../../../lib/debugLineVertexLayout';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { DEBUG_LINE_CHUNK_LINES } from '../../data/debugLineChunkLines.constants';
import { DEBUG_LINE_MAX_LINES } from '../../data/debugLineMaxLines.constants';
import { DEBUG_LINE_LAYOUT } from '../layouts/debugLineLayout';

/**
 * Upload `lines` (clamped to the buffer's capacity) and draw them as thick screen-aligned quads;
 * `viewProj` pairs with endpoints the caller already made camera-relative.
 */
export const drawDebugLines: DrawFn<
  DebugLineDef,
  [lines: readonly DebugLine[], viewProj: Float32Array, viewportSize: Vec2, pxPerRad: number]
> = (pass, debugLines, lines, viewProj, viewportSize, pxPerRad) => {
  const count = Math.min(lines.length, DEBUG_LINE_MAX_LINES);
  if (count === 0) return;
  const { device, pipelines, resources } = debugLines;
  const { fromAndWidth, to, color } = resources;

  for (let first = 0; first < count; first += DEBUG_LINE_CHUNK_LINES) {
    const n = Math.min(DEBUG_LINE_CHUNK_LINES, count - first);
    for (let i = 0; i < n; i++) {
      const line = lines[first + i]!;
      fromAndWidth.set(line.from, i * 4);
      fromAndWidth[i * 4 + 3] = line.width;
      to.set(line.to, i * 3);
      color.set(line.color, i * 4);
    }
    writeVertices(
      device,
      resources.instances,
      DEBUG_LINE_VERTEX_LAYOUT[1],
      { fromAndWidth, to, color },
      n,
      first,
    );
  }

  writeUniformBuffer(device, resources.uniforms, VERTEX.structs.CameraOnlyUniforms.uniform, {
    cam: { viewProj, viewportPx: viewportSize, pxPerRad },
  });

  pass.setPipeline(pipelines.lines);
  pass.setBindGroup(0, bindGroup(device, DEBUG_LINE_LAYOUT, { uniforms: resources.uniforms }));
  pass.setVertexBuffer(0, resources.corners);
  pass.setVertexBuffer(1, resources.instances);
  pass.draw(4, count, 0, 0);
};
