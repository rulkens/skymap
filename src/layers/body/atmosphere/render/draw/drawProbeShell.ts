import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { drawShellMesh } from '../../utils/drawShellMesh';
import { writeShellDepthFrame } from '../../utils/writeShellDepthFrame';
import { SHELL_LAYOUT } from '../layouts/shellLayout';

/**
 * Draws body `bodyId`'s atmosphere shell into a reflection-probe face, for a probe eye outside
 * it. The face has no scene depth (`farDepthView` is the far placeholder), so every ray runs to
 * the far wall or the planet. Each face is its own submit, so one buffer set serves all six.
 */
export const drawProbeShell: DrawFn<
  AtmosphereDef,
  [bodyId: string, uniforms: Float32Array, farDepthView: GPUTextureView, viewportPx: Vec2]
> = (pass, atmosphere, bodyId, uniforms, farDepthView, viewportPx) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  device.queue.writeBuffer(body.probeShell, 0, uniforms);
  // kmToLocal scales a sampled depth, and the far placeholder samples none.
  writeShellDepthFrame(atmosphere, body.probeDepthFrame, {
    frame: null,
    view: farDepthView,
    viewportPx,
    kmToLocal: 0,
  });
  drawShellMesh(
    pass,
    resources.mesh,
    cachedBindGroup(
      device,
      SHELL_LAYOUT,
      body.probeShell,
      resources.sampler,
      body.skyViewLut,
      body.transmittanceLut,
      resources.rings.cache.get(bodyId)?.strip ?? resources.placeholderRing,
      farDepthView,
      body.probeDepthFrame,
    ),
    [pipelines.probeShellMultiply, pipelines.probeShellAdd],
  );
};
