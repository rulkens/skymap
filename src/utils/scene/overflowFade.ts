/**
 * overflowFade — alpha for an overlay that POINTS AT a subject (the NEAR0 selection ring, a
 * caption and its leader), gone once pointing at it means nothing. A caption lifted `liftRadii`
 * radii leaves a centred view's top when the subject's diameter passes `1 / liftRadii` of the
 * short side, so it is gone by then, and the NEAR0 ring (`near0RingRadiusPx`) takes its caption's
 * band: ring, name and line dissolve together. With no lift, or a low one, the band ends where
 * 1.5× the subject reaches the screen edge.
 */

import type { FadeBand } from '../../@types/math/FadeBand';
import { fadeBand } from '../math/fadeBand';

// Subject diameter, as a fraction of the short side, over which an unlifted overlay dissolves.
const FULL_AT_FRACTION = 1 / 1.5;
const GONE_AT_FRACTION = 1.25 / 1.5;

// Reused: the edges scale with the viewport, and this runs per label per frame.
const band: FadeBand = { fullAt: 0, goneAt: 0 };

export function overflowFade(
  apparentDiameterPx: number,
  viewportShortSidePx: number,
  liftRadii = 0,
): number {
  band.fullAt = viewportShortSidePx * Math.min(FULL_AT_FRACTION, FULL_AT_FRACTION / liftRadii);
  band.goneAt = viewportShortSidePx * Math.min(GONE_AT_FRACTION, 1 / liftRadii);
  return fadeBand(band, apparentDiameterPx);
}
