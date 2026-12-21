import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import type { AtmosphereUniformValues } from '../../@types/AtmosphereUniformValues';
import { writeUniformBuffer } from '../../../../../utils/gpu/writeUniformBuffer';
import { ATMOSPHERE_UNIFORMS_LAYOUT } from '../../data/atmosphereStructLayouts.constants';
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
  [
    bodyId: string,
    uniforms: AtmosphereUniformValues,
    farDepthView: GPUTextureView,
    viewportPx: Vec2,
  ]
> = (pass, atmosphere, bodyId, uniforms, farDepthView, viewportPx) => {
  const { device, pipelines, resources } = atmosphere;
  const body = resources.bodies.cache.get(bodyId);
  if (body === undefined) return;
  writeUniformBuffer(device, body.probeShell, ATMOSPHERE_UNIFORMS_LAYOUT, uniforms);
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
    bindGroup(device, SHELL_LAYOUT, {
      uniforms: body.probeShell,
      lutSamp: resources.sampler,
      skyViewLut: body.skyViewLut,
      transmittanceLut: body.transmittanceLut,
      ringTexture: resources.rings.cache.get(bodyId)?.strip ?? resources.placeholderRing,
      sceneDepth: farDepthView,
      depthFrame: body.probeDepthFrame,
    }),
    [pipelines.probeShellMultiply, pipelines.probeShellAdd],
  );
};
