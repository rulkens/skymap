import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { MilkyWayPickDef } from '../../@types/MilkyWayPickDef';
import type { MilkyWayPickFrame } from '../../@types/MilkyWayPickFrame';
import { MILKY_WAY_CENTER_WORLD } from '../../../../../data/milkyWay/galacticCenter';
import { MILKY_WAY_RADIUS_MPC } from '../../../../../data/milkyWay/milkyWayRadiusMpc';
import { FADE_UNIFORMS_LAYOUT } from '../../../../../services/gpu/bindGroupLayouts/fadeUniforms';
import { bufferBindGroup } from '../../../../../services/gpu/resources/bufferBindGroup';
import PICK_VS from '../../../../../services/gpu/shaders/milkyWay/pick/vertex.wesl?static';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { MILKY_WAY_PICK_MIN_SIZE_PX } from '../../data/milkyWayPickMinSizePx';
import { MILKY_WAY_PICK_CAMERA_LAYOUT } from '../layouts/milkyWayPickCameraLayout';
import { MILKY_WAY_PICK_SOURCE_LAYOUT } from '../layouts/milkyWayPickSourceLayout';

/**
 * Record ONE pick billboard at `MILKY_WAY_CENTER_WORLD`, sized in the vertex shader from the
 * camera facts; gating on disc visibility is the caller's. The source block is scene constants
 * plus the pick code, rewritten whole each pick (32 bytes).
 */
export const drawMilkyWayPick: DrawFn<MilkyWayPickDef, [frame: MilkyWayPickFrame]> = (
  pass,
  pick,
  frame,
) => {
  const { device, pipelines, resources } = pick;
  const { CameraPosUniforms, MilkyWayPickUniforms } = PICK_VS.structs;
  writeUniformBuffer(device, resources.camera, CameraPosUniforms.uniform, {
    cam: { viewProj: frame.viewProj, viewportPx: frame.viewportPx, pxPerRad: frame.pxPerRad },
    camPosWorld: frame.camPosWorld,
    pxPerRad: frame.pxPerRad,
  });
  writeUniformBuffer(device, resources.source, MilkyWayPickUniforms.uniform, {
    centerWorld: MILKY_WAY_CENTER_WORLD,
    sourceCode: frame.pickCode,
    radiusMpc: MILKY_WAY_RADIUS_MPC,
    minSizePx: MILKY_WAY_PICK_MIN_SIZE_PX,
  });
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, bufferBindGroup(device, MILKY_WAY_PICK_CAMERA_LAYOUT, resources.camera));
  pass.setBindGroup(1, bufferBindGroup(device, FADE_UNIFORMS_LAYOUT, resources.fade));
  pass.setBindGroup(2, bufferBindGroup(device, MILKY_WAY_PICK_SOURCE_LAYOUT, resources.source));
  pass.draw(6, 1);
};
