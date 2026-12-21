import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { drawShellMesh } from '../../utils/drawShellMesh';
import { ensureAtmosphereBundle } from '../../utils/bundle/ensureAtmosphereBundle';
import { shellBindGroup } from '../../utils/bundle/shellBindGroup';
import { writeShellDepthFrame } from '../../utils/writeShellDepthFrame';

/**
 * The shell into a mesh probe's capture face, for a probe eye OUTSIDE the atmosphere: no scene
 * depth (with FAR depth every pixel takes the far wall and the analytic ground sphere ends the
 * rays that hit the planet), pipelines that carry the face's depth format, and its own uniform
 * buffers and bind group. Each capture face is its own submit, so one buffer serves six.
 */
export const drawProbeShell: DrawFn<
  AtmosphereDef,
  [bodyId: string, uniforms: Float32Array, farDepthView: GPUTextureView, viewportPx: Vec2]
> = (pass, atmosphere, bodyId, uniforms, farDepthView, viewportPx) => {
  const { device, pipelines, resources } = atmosphere;
  const bundle = ensureAtmosphereBundle(atmosphere, bodyId);
  device.queue.writeBuffer(bundle.probeUniformBuffer, 0, uniforms);
  // kmToLocal scales a sampled depth, and FAR_DEPTH samples none.
  writeShellDepthFrame(atmosphere, bundle.probeDepthFrameBuffer, {
    frame: null,
    view: farDepthView,
    viewportPx,
    kmToLocal: 0,
  });
  if (bundle.probeBindGroup === null || bundle.probeDepthView !== farDepthView) {
    bundle.probeDepthView = farDepthView;
    bundle.probeBindGroup = shellBindGroup(
      atmosphere,
      `atmosphere-probe-shell-bg-${bodyId}`,
      bundle,
      bundle.probeUniformBuffer,
      bundle.probeDepthFrameBuffer,
      farDepthView,
    );
  }
  drawShellMesh(pass, resources.mesh, bundle.probeBindGroup, [
    pipelines.probeShellMultiply,
    pipelines.probeShellAdd,
  ]);
};
