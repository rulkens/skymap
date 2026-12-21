import type { OrbitCamera } from '../../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../../@types/camera/projection/ViewFrustum';
import type { PickWindow } from '../../../../../@types/engine/frame/PickWindow';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { Vec2 } from '../../../../../../packages/shared/src/@types/math/Vec2';
import type { ZoneOfAvoidanceTuning } from '../../../@types/ZoneOfAvoidanceTuning';
import type { ZoneOfAvoidanceDef } from '../../@types/ZoneOfAvoidanceDef';
import type { ZoneOfAvoidanceShell } from '../../@types/ZoneOfAvoidanceShell';
import { packPickWord } from '../../../../../data/selectionEncoding';
import { cachedBindGroup } from '../../../../../services/gpu/resources/cachedBindGroup';
import { pickWindowNdc } from '../../../../../utils/gpu/pickWindowNdc';
import { writeZoneOfAvoidanceUniforms } from '../../utils/writeZoneOfAvoidanceUniforms';
import { ZONE_OF_AVOIDANCE_LAYOUT } from '../layouts/zoneOfAvoidanceLayout';

/**
 * Pick twin of `drawZoneOfAvoidance`: the same quad and uniforms against the r32uint pipeline.
 * The rays keep the canvas frustum; `window` (a rectangle of the `canvasPx` canvas) says which
 * part the pick target covers. `pickCode` is the band's, packed into the stamp.
 */
export const drawZoneOfAvoidancePick: DrawFn<
  ZoneOfAvoidanceDef,
  [
    cam: OrbitCamera,
    frustum: ViewFrustum,
    canvasPx: Vec2,
    window: PickWindow,
    tuning: ZoneOfAvoidanceTuning,
    shell: ZoneOfAvoidanceShell,
    fadeAlpha: number,
    pickCode: number,
  ]
> = (pass, band, cam, frustum, canvasPx, window, tuning, shell, fadeAlpha, pickCode) => {
  const { device, pipelines, resources } = band;
  writeZoneOfAvoidanceUniforms(
    resources.scratch,
    cam,
    frustum,
    tuning,
    shell,
    fadeAlpha,
    pickWindowNdc(window, canvasPx),
    packPickWord(pickCode, 0),
  );
  device.queue.writeBuffer(resources.uniforms, 0, resources.scratch.f32);
  pass.setPipeline(pipelines.pick);
  pass.setBindGroup(0, cachedBindGroup(device, ZONE_OF_AVOIDANCE_LAYOUT, resources.uniforms));
  pass.draw(6, 1);
};
