// Tuning anchors live in `data/rendering/starExposureRamp.constants.ts`, documented there.
import {
  SHADER_BAKED_NEAR_EXPOSURE,
  RAMP_NEAR_MPC,
  RAMP_MID_MPC,
  RAMP_FAR_MPC,
} from '../../data/rendering/starExposureRamp.constants';

/**
 * DISPLAY exposure multiplier at a camera distance: inverse-square flux dims
 * too fast for a monitor that can't dark-adapt, so the starfield is lifted as
 * the camera pulls back. Three eye-tuned ABSOLUTE anchors at the `RAMP_*_MPC`
 * distances, geometric (log-exposure vs log-distance) between them. The result
 * is a RATIO to `SHADER_BAKED_NEAR_EXPOSURE`, which the shader already bakes
 * into `STAR_FLUX_EXPOSURE`. The parameter defaults are the unbent ramp on
 * that baseline; the shipped values are the slice's `initialState`.
 */
export function starExposureRamp(
  camDistMpc: number,
  nearX: number = SHADER_BAKED_NEAR_EXPOSURE,
  midX: number = 23,
  farX: number = 28,
): number {
  const nearScale = nearX / SHADER_BAKED_NEAR_EXPOSURE;
  const midScale = midX / SHADER_BAKED_NEAR_EXPOSURE;
  if (camDistMpc <= RAMP_NEAR_MPC) return nearScale;
  if (camDistMpc >= RAMP_FAR_MPC) return farX / SHADER_BAKED_NEAR_EXPOSURE;

  const logD = Math.log10(camDistMpc);
  if (camDistMpc <= RAMP_MID_MPC) {
    const t =
      (logD - Math.log10(RAMP_NEAR_MPC)) / (Math.log10(RAMP_MID_MPC) - Math.log10(RAMP_NEAR_MPC));
    return nearScale * (midX / nearX) ** t;
  }
  const t =
    (logD - Math.log10(RAMP_MID_MPC)) / (Math.log10(RAMP_FAR_MPC) - Math.log10(RAMP_MID_MPC));
  return midScale * (farX / midX) ** t;
}
