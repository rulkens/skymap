import type { Vec2 } from '../../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { DebugLine } from '../../@types/DebugLine';
import type { DebugLineDef } from '../../@types/DebugLineDef';
import VERTEX from '../../../../shaders/debugLines/vertex.wesl?static';
import { DEBUG_LINE_INSTANCE_LAYOUT } from '../../../../lib/debugLineInstanceLayout';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { DEBUG_LINE_MAX_LINES } from '../../data/debugLineMaxLines';
import { DEBUG_LINE_LAYOUT } from '../layouts/debugLineLayout';

const INSTANCE_FLOATS = DEBUG_LINE_INSTANCE_LAYOUT.arrayStride / 4;
// Lines go up in chunks through this scratch, so a long route allocates nothing and the scratch stays small.
const CHUNK_LINES = 256;
const CHUNK = new Float32Array(CHUNK_LINES * INSTANCE_FLOATS);
const CAMERA_SCRATCH = new Float32Array(VERTEX.structs.CameraOnlyUniforms.uniform.size / 4);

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

  for (let first = 0; first < count; first += CHUNK_LINES) {
    const n = Math.min(CHUNK_LINES, count - first);
    for (let i = 0; i < n; i++) {
      const line = lines[first + i]!;
      const base = i * INSTANCE_FLOATS;
      CHUNK.set(line.from, base);
      CHUNK[base + 3] = line.width;
      CHUNK.set(line.to, base + 4);
      CHUNK.set(line.color, base + 8);
    }
    device.queue.writeBuffer(
      resources.instances,
      first * DEBUG_LINE_INSTANCE_LAYOUT.arrayStride,
      CHUNK,
      0,
      n * INSTANCE_FLOATS,
    );
  }

  writeUniforms(VERTEX.structs.CameraOnlyUniforms.uniform, CAMERA_SCRATCH, {
    cam: { viewProj, viewportPx: viewportSize, pxPerRad },
  });
  device.queue.writeBuffer(resources.uniforms, 0, CAMERA_SCRATCH);

  pass.setPipeline(pipelines.lines);
  pass.setBindGroup(0, cachedBindGroup(device, DEBUG_LINE_LAYOUT, resources.uniforms));
  pass.setVertexBuffer(0, resources.corners);
  pass.setVertexBuffer(1, resources.instances);
  pass.draw(4, count, 0, 0);
};
