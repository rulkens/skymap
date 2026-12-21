import type { OrbitCamera } from '../../../../../@types/camera/orbitCamera/OrbitCamera';
import type { ViewFrustum } from '../../../../../@types/camera/projection/ViewFrustum';
import type { DrawFn } from '../../../../../@types/rendering/DrawFn';
import type { ZoneOfAvoidanceTuning } from '../../../@types/ZoneOfAvoidanceTuning';
import type { ZoneOfAvoidanceDef } from '../../@types/ZoneOfAvoidanceDef';
import type { ZoneOfAvoidanceShell } from '../../@types/ZoneOfAvoidanceShell';
import { bindGroup } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroup';
import { WHOLE_CANVAS_NDC } from '../../data/zoneOfAvoidanceWholeCanvas.constants';
import { writeZoneOfAvoidanceUniforms } from '../../utils/writeZoneOfAvoidanceUniforms';
import { ZONE_OF_AVOIDANCE_LAYOUT } from '../layouts/zoneOfAvoidanceLayout';

/**
 * Draw the band as one fullscreen quad; the rays span `cam`'s basis by `frustum`, the view's.
 * `shell` bounds the radii and the longitude-dependent latitude-limit curve; `fadeAlpha` is the
 * handed fade, multiplied into the additive contribution alongside `tuning.intensity`. Writes the
 * whole-canvas rect every call: the pick draw shares this buffer and leaves its own.
 */
export const drawZoneOfAvoidance: DrawFn<
  ZoneOfAvoidanceDef,
  [
    cam: OrbitCamera,
    frustum: ViewFrustum,
    tuning: ZoneOfAvoidanceTuning,
    shell: ZoneOfAvoidanceShell,
    fadeAlpha: number,
  ]
> = (pass, band, cam, frustum, tuning, shell, fadeAlpha) => {
  const { device, pipelines, resources } = band;
  writeZoneOfAvoidanceUniforms(
    device,
    resources.uniforms,
    cam,
    frustum,
    tuning,
    shell,
    fadeAlpha,
    WHOLE_CANVAS_NDC,
    0,
  );
  pass.setPipeline(pipelines.band);
  pass.setBindGroup(
    0,
    bindGroup(device, ZONE_OF_AVOIDANCE_LAYOUT, { uniforms: resources.uniforms }),
  );
  pass.draw(6, 1);
};
