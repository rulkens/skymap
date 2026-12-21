import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodyPointPickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodyPointPickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { BODY_PICK_GLINT_STRIDE } from '../../data/bodyPickGlintStride';
import { BODY_PICK_POINT_STRIDE } from '../../data/bodyPickPointStride';
import { bodyPickPointCall } from '../../utils/bodyPickPointCall';
import { scratchFloats } from '../../../../resources/scratchFloats';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { BODY_PICK_POINT_LAYOUT } from '../layouts/bodyPickPointLayout';

const CAMERA = STAR_POINT_PICK.structs.CameraUniforms.uniform;

/**
 * Record a sub-pixel body point partition as one instanced pick-billboard draw. Safe to call once
 * per caller per submit (scene stars, glints, black-hole markers): each takes the next slot, whose
 * buffers grow to its batch (no cap on calls or points). The
 * glint variant carries a `bandClass` per point, required by its type so a forgotten class cannot
 * default to Earth's band. An empty batch costs no slot.
 */
export const drawBodyPickPoints: DrawFn<BodyPickDef, [args: BodyPointPickArgs]> = (
  pass,
  pick,
  args,
) => {
  const { vp, viewportPx, pxPerRad, points } = args;
  const n = points.length;
  if (n === 0) return;
  const { device, pipelines, resources } = pick;
  const slot = resources.pointCursor[0]!;
  resources.pointCursor[0] = slot + 1;

  const glintPoints = args.variant === 'glint' ? args.points : null;
  const stride = glintPoints !== null ? BODY_PICK_GLINT_STRIDE : BODY_PICK_POINT_STRIDE;
  const words = stride / 4;
  const f32 = scratchFloats(device, resources.staging, n * words);
  const u32 = new Uint32Array(f32.buffer);
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const base = i * words;
    f32[base] = p.posRelCamMpc[0];
    f32[base + 1] = p.posRelCamMpc[1];
    f32[base + 2] = p.posRelCamMpc[2];
    u32[base + 3] = p.packedId >>> 0;
    if (glintPoints !== null) u32[base + 4] = glintPoints[i]!.bandClass >>> 0;
  }

  const call = bodyPickPointCall(pick, slot);
  writeUniforms(CAMERA, resources.cameraScratch, { viewProj: vp, viewportPx, pxPerRad });
  device.queue.writeBuffer(call.uniforms, 0, resources.cameraScratch);
  const instances = ensureBufferBytes(device, call.instances, n * stride);
  device.queue.writeBuffer(instances, 0, f32.buffer, 0, n * stride);

  pass.setPipeline(glintPoints !== null ? pipelines.glints : pipelines.points);
  pass.setBindGroup(
    0,
    cachedBindGroup(device, BODY_PICK_POINT_LAYOUT, sizedBufferBinding(call.uniforms, CAMERA.size)),
    [0],
  );
  pass.setVertexBuffer(0, instances);
  // Six vertices per instanced billboard quad (lib/billboard's quadCorner).
  pass.draw(6, n);
};
