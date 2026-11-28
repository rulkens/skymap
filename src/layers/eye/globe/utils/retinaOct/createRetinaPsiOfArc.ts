import { RETINA_SEMI_AXIS_Z_MM } from '../../data/retinaOct/eyeRetinaEllipsoid.constants';
import { retinaWallFrame } from './retinaWallFrame';

const TABLE_STEPS = 2000;
// Headroom on the meridian table: near the pole psi is about arc / the polar semi-axis.
const PSI_TABLE_HEADROOM = 2;

/** The polar angle at which a meridian of the retina ellipsoid has run `arcMm` from the back pole,
 *  for arcs up to `maxArcMm`; meridians are the surface's geodesics from the pole, so (arc,
 *  azimuth) are the geodesic polar coordinates the retina relief bake lays the OCT on (retinaRelief.py). */
export function createRetinaPsiOfArc(maxArcMm: number): (arcMm: number) => number {
  const maxPsiRad = (PSI_TABLE_HEADROOM * maxArcMm) / RETINA_SEMI_AXIS_Z_MM;
  const arcs = new Float64Array(TABLE_STEPS + 1);
  let previous = retinaWallFrame(0, 0).pointMm;
  for (let step = 1; step <= TABLE_STEPS; step++) {
    const point = retinaWallFrame((step / TABLE_STEPS) * maxPsiRad, 0).pointMm;
    arcs[step] =
      arcs[step - 1]! +
      Math.hypot(point[0] - previous[0], point[1] - previous[1], point[2] - previous[2]);
    previous = point;
  }
  return (arcMm) => {
    let low = 0;
    let high = TABLE_STEPS;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (arcs[middle]! <= arcMm) low = middle;
      else high = middle;
    }
    const share = (arcMm - arcs[low]!) / (arcs[high]! - arcs[low]!);
    return ((low + Math.min(Math.max(share, 0), 1)) / TABLE_STEPS) * maxPsiRad;
  };
}
