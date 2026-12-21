import type { Ready } from '../../../../../@types/rendering/Ready';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import type { AtmosphereShellDepth } from '../../@types/AtmosphereShellDepth';
import { drawShellMesh } from '../../utils/drawShellMesh';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';
import { shellBindGroup } from '../../utils/bundle/shellBindGroup';
import { writeShellDepthFrame } from '../../utils/writeShellDepthFrame';

/**
 * Body `bodyId`'s shell into the open foreground pass: MULTIPLY (extinction of the
 * destination) then ADD (in-scatter), or one dual-source draw. OUTSIDE the atmosphere top
 * only; inside it, `drawAerialPerspective`. `depth.view` keys the bind group, so a new view
 * (after a `renderTargets` reallocation) rebuilds it rather than pointing at a destroyed texture.
 */
export function drawAtmosphereShell(
  pass: GPURenderPassEncoder,
  atmosphere: Ready<AtmosphereDef>,
  bodyId: string,
  uniforms: Float32Array,
  depth: AtmosphereShellDepth,
): void {
  const { device, pipelines, resources } = atmosphere;
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  device.queue.writeBuffer(bundle.shellUniformBuffer, 0, uniforms);
  writeShellDepthFrame(atmosphere, bundle.depthFrameBuffer, depth);
  if (bundle.shellBindGroup === null || bundle.shellDepthView !== depth.view) {
    bundle.shellDepthView = depth.view;
    bundle.shellBindGroup = shellBindGroup(
      atmosphere,
      `atmosphere-shell-bg-${bodyId}`,
      bundle,
      bundle.shellUniformBuffer,
      bundle.depthFrameBuffer,
      depth.view,
    );
  }
  drawShellMesh(pass, resources.mesh, bundle.shellBindGroup, [pipelines.shell, pipelines.shellAdd]);
}
