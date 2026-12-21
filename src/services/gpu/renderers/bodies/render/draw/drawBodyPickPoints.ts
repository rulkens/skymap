import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodyPointPickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodyPointPickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../resources/bindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { BODY_PICK_GLINT_STRIDE } from '../../data/bodyPickGlintStride.constants';
import { BODY_PICK_POINT_STRIDE } from '../../data/bodyPickPointStride.constants';
import { bodyPickPointCall } from '../../utils/bodyPickPointCall';
import { scratchFloats } from '../../../../resources/scratchFloats';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { BODY_PICK_POINT_LAYOUT } from '../layouts/bodyPickPointLayout';

const CAMERA = STAR_POINT_PICK.structs.CameraUniforms.uniform;

/**
 * Records a sub-pixel body point partition as one instanced pick-billboard draw. `args.callKey`
 * names this draw within its submit (scene stars, glints and black-hole markers each have their
 * own): draws sharing a key would share buffers and all see the last write. The
 * glint variant carries a `bandClass` per point, required by its type so a forgotten class cannot
 * default to Earth's band. An empty batch draws nothing.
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

  const call = bodyPickPointCall(pick, args.callKey);
  writeUniformBuffer(device, call.uniforms, CAMERA, { viewProj: vp, viewportPx, pxPerRad });
  const instances = ensureBufferBytes(device, call.instances, n * stride);
  device.queue.writeBuffer(instances, 0, f32.buffer, 0, n * stride);

  pass.setPipeline(glintPoints !== null ? pipelines.glints : pipelines.points);
  pass.setBindGroup(
    0,
    bindGroup(device, BODY_PICK_POINT_LAYOUT, {
      camera: sizedBufferBinding(call.uniforms, CAMERA.size),
    }),
    [0],
  );
  pass.setVertexBuffer(0, instances);
  // Six vertices per instanced billboard quad (lib/billboard's quadCorner).
  pass.draw(6, n);
};
