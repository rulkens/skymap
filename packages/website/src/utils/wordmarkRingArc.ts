import { PLANET, RING } from '../components/shared/text/Wordmark/Wordmark.constants.ts';

/** One half of the ring ellipse, tip to tip through the planet's centre; `sweep` picks back (1) or front (0). */
export const wordmarkRingArc = (sweep: 0 | 1) =>
  `M ${PLANET.cx - RING.rx} ${PLANET.cy} A ${RING.rx} ${RING.ry} 0 0 ${sweep} ${PLANET.cx + RING.rx} ${PLANET.cy}`;
