import type { Resourced } from '../../../../@types/rendering/Resourced';
import type { Renderer } from '../../../../@types/rendering/Renderer';
import { writeUniformBuffer } from '../../../../utils/gpu/writeUniformBuffer';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import type { AtmosphereShellDepth } from '../@types/AtmosphereShellDepth';
import { SHELL_DEPTH_FRAME_LAYOUT } from '../data/atmosphereStructLayouts.constants';
import { NO_DEPTH_FRAME } from '../data/noDepthFrame.constants';

export function writeShellDepthFrame(
  atmosphere: Resourced<AtmosphereDef>,
  buffer: GPUBuffer,
  depth: AtmosphereShellDepth,
): void {
  const { device, resources } = atmosphere;
  // A null frame arrives with the far-cleared placeholder view, so FAR_DEPTH never reads it.
  writeUniformBuffer(device, buffer, SHELL_DEPTH_FRAME_LAYOUT, {
    invMvp: depth.frame?.invMvp ?? NO_DEPTH_FRAME.invMvp,
    camPosKm: depth.frame?.camPosKm ?? NO_DEPTH_FRAME.camPosKm,
    viewportPx: depth.viewportPx,
    kmToLocal: depth.kmToLocal,
  });
}
