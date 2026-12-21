import type { Renderer } from '../../../../@types/rendering/Renderer';
import { writeUniforms } from '../../../../utils/gpu/writeUniforms';
import type { AtmosphereDef } from '../@types/AtmosphereDef';
import type { AtmosphereShellDepth } from '../@types/AtmosphereShellDepth';
import { SHELL_DEPTH_FRAME_LAYOUT } from '../data/atmosphereStructLayouts';
import { NO_DEPTH_FRAME } from '../data/noDepthFrame';

export function writeShellDepthFrame(
  atmosphere: Renderer<AtmosphereDef>,
  buffer: GPUBuffer,
  depth: AtmosphereShellDepth,
): void {
  const { device, resources } = atmosphere;
  // A null frame arrives with the far-cleared placeholder view, so FAR_DEPTH never reads it.
  writeUniforms(SHELL_DEPTH_FRAME_LAYOUT, resources.depthFrameScratch, {
    invMvp: depth.frame?.invMvp ?? NO_DEPTH_FRAME.invMvp,
    camPosKm: depth.frame?.camPosKm ?? NO_DEPTH_FRAME.camPosKm,
    viewportPx: depth.viewportPx,
    kmToLocal: depth.kmToLocal,
  });
  device.queue.writeBuffer(buffer, 0, resources.depthFrameScratch);
}
