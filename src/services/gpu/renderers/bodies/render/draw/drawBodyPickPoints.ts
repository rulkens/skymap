import type { Ready } from '../../../../../../@types/rendering/Ready';
import type { BodyPointPickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodyPointPickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { writeUniforms } from '../../../../../../utils/gpu/writeUniforms';
import { cachedBindGroup } from '../../../../resources/cachedBindGroup';
import { bindGroupLayout } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { BODY_PICK_GLINT_STRIDE } from '../../data/bodyPickGlintStride';
import { BODY_PICK_MAX_POINT_CALLS } from '../../data/bodyPickMaxPointCalls';
import { BODY_PICK_MAX_POINTS } from '../../data/bodyPickMaxPoints';
import { BODY_PICK_POINT_STRIDE } from '../../data/bodyPickPointStride';
import { BODY_PICK_SLOT_STRIDE } from '../../data/bodyPickSlotStride';
import { bodyPickCursors } from '../../utils/bodyPickCursors';
import { BODY_PICK_POINT_LAYOUT } from '../layouts/bodyPickPointLayout';

const CAMERA = STAR_POINT_PICK.structs.CameraUniforms.uniform;
// Written and uploaded within one call, so one scratch serves every instance.
const CAMERA_SCRATCH = new Float32Array(CAMERA.size / 4);
const INSTANCE_BYTES = new ArrayBuffer(BODY_PICK_MAX_POINTS * BODY_PICK_GLINT_STRIDE);
const INSTANCE_F32 = new Float32Array(INSTANCE_BYTES);
const INSTANCE_U32 = new Uint32Array(INSTANCE_BYTES);

/**
 * Record a sub-pixel body point partition as one instanced pick-billboard draw. Safe to call once
 * per caller per submit (scene stars, glints, black-hole markers): each takes the next slot. The
 * glint variant carries a `bandClass` per point, required by its type so a forgotten class cannot
 * default to Earth's band. An empty batch costs no slot.
 */
export function drawBodyPickPoints(
  pass: GPURenderPassEncoder,
  pick: Ready<BodyPickDef>,
  args: BodyPointPickArgs,
): void {
  const { vp, viewportPx, pxPerRad, points } = args;
  const n = Math.min(points.length, BODY_PICK_MAX_POINTS);
  if (n === 0) return;
  const { device, pipelines, resources } = pick;
  const cursors = bodyPickCursors.get(resources.sphereUniforms) ?? { sphere: 0, point: 0 };
  bodyPickCursors.set(resources.sphereUniforms, cursors);
  if (cursors.point >= BODY_PICK_MAX_POINT_CALLS) return;
  const slot = cursors.point;
  cursors.point += 1;

  const glintPoints = args.variant === 'glint' ? args.points : null;
  const stride = glintPoints !== null ? BODY_PICK_GLINT_STRIDE : BODY_PICK_POINT_STRIDE;
  const words = stride / 4;
  for (let i = 0; i < n; i++) {
    const p = points[i]!;
    const base = i * words;
    INSTANCE_F32[base] = p.posRelCamMpc[0];
    INSTANCE_F32[base + 1] = p.posRelCamMpc[1];
    INSTANCE_F32[base + 2] = p.posRelCamMpc[2];
    INSTANCE_U32[base + 3] = p.packedId >>> 0;
    if (glintPoints !== null) INSTANCE_U32[base + 4] = glintPoints[i]!.bandClass >>> 0;
  }

  writeUniforms(CAMERA, CAMERA_SCRATCH, { viewProj: vp, viewportPx, pxPerRad });
  const uniformOffset = slot * BODY_PICK_SLOT_STRIDE;
  const instanceOffset = slot * BODY_PICK_MAX_POINTS * BODY_PICK_GLINT_STRIDE;
  device.queue.writeBuffer(resources.pointUniforms, uniformOffset, CAMERA_SCRATCH);
  device.queue.writeBuffer(resources.pointInstances, instanceOffset, INSTANCE_BYTES, 0, n * stride);

  pass.setPipeline(glintPoints !== null ? pipelines.glints : pipelines.points);
  pass.setBindGroup(
    0,
    cachedBindGroup(resources.pointUniforms, () =>
      device.createBindGroup({
        label: 'body-pick-point-bg',
        layout: bindGroupLayout(device, BODY_PICK_POINT_LAYOUT),
        entries: [{ binding: 0, resource: { buffer: resources.pointUniforms, size: CAMERA.size } }],
      }),
    ),
    [uniformOffset],
  );
  pass.setVertexBuffer(0, resources.pointInstances, instanceOffset);
  // Six vertices per instanced billboard quad (lib/billboard's quadCorner).
  pass.draw(6, n);
}
