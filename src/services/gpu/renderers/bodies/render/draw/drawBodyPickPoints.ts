import type { DrawFn } from '../../../../../../@types/rendering/DrawFn';
import type { BodyPointPickArgs } from '../../../../../../@types/rendering/bodyPickRenderer/BodyPointPickArgs';
import type { BodyPickDef } from '../../@types/BodyPickDef';
import STAR_POINT_PICK from '../../../../shaders/bodies/starPointPick.wesl?static';
import { writeUniformBuffer } from '../../../../../../utils/gpu/writeUniformBuffer';
import { bindGroup } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { sizedBufferBinding } from '../../../../resources/sizedBufferBinding';
import { bodyPickPointCall } from '../../utils/bodyPickPointCall';
import { writeVertices } from '../../../../../../utils/gpu/writeVertices';
import { ensureBufferBytes } from '../../../../resources/ensureBufferBytes';
import { BODY_PICK_GLINT_VERTEX_LAYOUT } from '../layouts/bodyPickGlintVertexLayout';
import { BODY_PICK_POINT_VERTEX_LAYOUT } from '../layouts/bodyPickPointVertexLayout';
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

  const posRelCamMpc = points.flatMap((p) => p.posRelCamMpc);
  const packedId = points.map((p) => p.packedId >>> 0);
  const glintPoints = args.variant === 'glint' ? args.points : null;
  const layout =
    glintPoints !== null ? BODY_PICK_GLINT_VERTEX_LAYOUT[0] : BODY_PICK_POINT_VERTEX_LAYOUT[0];
  const call = bodyPickPointCall(pick, args.callKey);
  writeUniformBuffer(device, call.uniforms, CAMERA, { viewProj: vp, viewportPx, pxPerRad });
  const instances = ensureBufferBytes(device, call.instances, n * layout.arrayStride);
  if (glintPoints !== null) {
    const bandClass = glintPoints.map((p) => p.bandClass >>> 0);
    writeVertices(
      device,
      instances,
      BODY_PICK_GLINT_VERTEX_LAYOUT[0],
      { posRelCamMpc, packedId, bandClass },
      n,
    );
  } else {
    writeVertices(
      device,
      instances,
      BODY_PICK_POINT_VERTEX_LAYOUT[0],
      { posRelCamMpc, packedId },
      n,
    );
  }

  pass.setPipeline(glintPoints !== null ? pipelines.glints : pipelines.points);
  pass.setBindGroup(
    0,
    bindGroup(device, BODY_PICK_POINT_LAYOUT, {
      camera: sizedBufferBinding(call.uniforms, CAMERA.size),
    }),
  );
  pass.setVertexBuffer(0, instances);
  // Six vertices per instanced billboard quad (lib/billboard's quadCorner).
  pass.draw(6, n);
};
