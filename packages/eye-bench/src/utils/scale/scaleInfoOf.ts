import type { ScaleInfo } from '../../../../../src/@types/engine/ScaleInfo';
import { SCALE_TARGET_PX } from '../../../../../src/data/layout/scaleTargetPx';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { computeScaleInfo } from '../../../../../src/services/engine/helpers/scaleBar';
import type { BenchCamera } from '../../../@types/camera/BenchCamera';
import { BENCH_FOV_Y_DEG } from '../../data/eyeBench.constants';

/** The app's scale bar at the depth the camera looks at: the orbit target on the body arm, its
 * distance in the scene's unit (`metresPerUnit`, `BENCH_SCENES`), or the site (the fovea) on the
 * site arm. The app's helper measures in Mpc. */
export function scaleInfoOf(
  camera: BenchCamera,
  widthCss: number,
  heightCss: number,
  metresPerUnit: number,
): ScaleInfo | null {
  const depthM = camera.arm === 'body' ? camera.pose.distMm * metresPerUnit : camera.pose.rangeM;
  return computeScaleInfo({
    cam: { distance: depthM * SCALE_UNITS.M_TO_MPC, fovYRad: (BENCH_FOV_Y_DEG * Math.PI) / 180 },
    canvasSize: { width: widthCss, height: heightCss },
    targetPx: SCALE_TARGET_PX,
  });
}
