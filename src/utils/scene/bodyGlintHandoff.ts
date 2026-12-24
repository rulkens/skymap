import { GLINT_DIM_START_PX } from '../../data/rendering/glintDimStartPx.constants';
import { smoothstep } from '../math/smoothstep';

/**
 * bodyGlintHandoff — the share of its star-like light a body's dot keeps at this size. A
 * sphere is lit far below the stars' scale, so the light on screen (dot plus any drawn disc)
 * falls, geometrically in the log of the size, from the dot's to what the disc will give once
 * it covers the dot; there the dot is gone. Diameters in device px. `discToDotRadiance` is the
 * disc's radiance over the dot's saturated one, both linear HDR.
 */
export function bodyGlintHandoff(
  diameterPx: number,
  resolvePx: number,
  dotDiameterPx: number,
  discToDotRadiance: number,
): number {
  if (diameterPx <= GLINT_DIM_START_PX) return 1;
  const coveredPx = Math.max(dotDiameterPx, resolvePx);
  if (diameterPx >= coveredPx) return 0;
  // In units of the whole dot's light, so the areas are squared diameter ratios.
  const discLight = (px: number): number => discToDotRadiance * (px / dotDiameterPx) ** 2;
  const t = smoothstep(Math.log(GLINT_DIM_START_PX), Math.log(coveredPx), Math.log(diameterPx));
  const total = discLight(coveredPx) ** t;
  const drawn = diameterPx >= resolvePx ? discLight(diameterPx) : 0;
  return Math.min(Math.max(total - drawn, 0), 1);
}
