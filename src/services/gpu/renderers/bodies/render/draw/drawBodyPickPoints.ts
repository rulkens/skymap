import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { BodyPointPickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodyPointPickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { BODY_PICK_GLINT_STRIDE } from '../../data/bodyPickGlintStride';
import { BODY_PICK_POINT_STRIDE } from '../../data/bodyPickPointStride';
import { bodyPickCursors } from '../../utils/bodyPickCursors';
import { bodyPickPointCall } from '../../utils/bodyPickPointCall';
import { ensureBodyPickStaging } from '../../utils/ensureBodyPickStaging';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { BODY_PICK_POINT_LAYOUT } from '../layouts/bodyPickPointLayout';

const CAMERA = STAR_POINT_PICK.structs.CameraUniforms.uniform;
// Written and uploaded within one call, so one scratch serves every instance.
const CAMERA_SCRATCH = new Float32Array(CAMERA.size / 4);

/**
 * Record a sub-pixel body point partition as one instanced pick-billboard draw. Safe to call once
 * per caller per submit (scene stars, glints, black-hole markers): each takes the next slot, whose
 * buffers grow to its batch (no cap on calls or points). The
 * glint variant carries a `bandClass` per point, required by its type so a forgotten class cannot
 * default to Earth's band. An empty batch costs no slot.
 */
export function drawBodyPickPoints(
  pass: GPURenderPassEncoder,
  pick: Ready<BodyPickDef>,
  args: BodyPointPickArgs,
): void {
  const { vp, viewportPx, pxPerRad, points } = args;
  const n = points.length;
  if (n === 0) return;
  const { device, pipelines, resources } = pick;
  const cursors = bodyPickCursors.get(resources.sphereUniforms) ?? { sphere: 0, point: 0 };
  bodyPickCursors.set(resources.sphereUniforms, cursors);
  const slot = cursors.point;
  cursors.point += 1;

  const glintPoints = args.variant === 'glint' ? args.points : null;
  const stride = glintPoints !== null ? BODY_PICK_GLINT_STRIDE : BODY_PICK_POINT_STRIDE;
  const words = stride / 4;
  const { staging } = resources;
  ensureBodyPickStaging(staging, n * stride);
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const base = i * words;
    staging.f32[base] = p.posRelCamMpc[0];
    staging.f32[base + 1] = p.posRelCamMpc[1];
    staging.f32[base + 2] = p.posRelCamMpc[2];
    staging.u32[base + 3] = p.packedId >>> 0;
    if (glintPoints !== null) staging.u32[base + 4] = glintPoints[i]!.bandClass >>> 0;
  }

  const call = bodyPickPointCall(pick, slot);
  writeUniforms(CAMERA, CAMERA_SCRATCH, { viewProj: vp, viewportPx, pxPerRad });
  device.queue.writeBuffer(call.uniforms, 0, CAMERA_SCRATCH);
  const instances = ensureBufferBytes(device, call.instances, n * stride);
  device.queue.writeBuffer(instances, 0, staging.bytes, 0, n * stride);

  pass.setPipeline(glintPoints !== null ? pipelines.glints : pipelines.points);
  pass.setBindGroup(
    0,
    cachedBindGroup(device, BODY_PICK_POINT_LAYOUT, sizedBufferBinding(call.uniforms, CAMERA.size)),
    [0],
  );
  pass.setVertexBuffer(0, instances);
  // Six vertices per instanced billboard quad (lib/billboard's quadCorner).
  pass.draw(6, n);
}
