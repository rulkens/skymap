import { fadeBand } from '../math/fadeBand';

/**
 * bodyGlintHandoff — how much of a glint still shows beside its own body: all of it until
 * the sphere or mesh draws (`resolvePx`), none once the body is as wide as the dot. Both
 * diameters in device px.
 */
export function bodyGlintHandoff(
  diameterPx: number,
  resolvePx: number,
  glintDiameterPx: number,
): number {
  if (diameterPx <= resolvePx) return 1;
  // Also the tuning that draws the dot no wider than `resolvePx`: no band to fade over.
  if (diameterPx >= glintDiameterPx) return 0;
  return fadeBand({ fullAt: resolvePx, goneAt: glintDiameterPx }, diameterPx);
}
