/** sampleOvalOnChart — the grid's probability at a chart position (`OvalFrame`): `radiusKm` along
 *  the ground from the oval's centre, at `azimuth` radians. */

import type { OvalFrame } from '../@types/OvalFrame';
import { EARTH_DATUM_RADIUS_M } from '../../../../data/bodies/earthDatumRadiusM';
import { sampleOval } from './sampleOval';

const RAD_TO_DEG = 180 / Math.PI;

export function sampleOvalOnChart(
  oval: Uint8Array,
  frame: OvalFrame,
  azimuth: number,
  radiusKm: number,
): number {
  const angle = (radiusKm * 1000) / EARTH_DATUM_RADIUS_M;
  const towards = Math.sin(angle);
  const direction = [0, 1, 2].map(
    (axis) =>
      Math.cos(angle) * frame.centre[axis]! +
      towards * (Math.cos(azimuth) * frame.east[axis]! + Math.sin(azimuth) * frame.north[axis]!),
  );
  return sampleOval(
    oval,
    Math.atan2(direction[1]!, direction[0]!) * RAD_TO_DEG,
    Math.asin(Math.min(Math.max(direction[2]!, -1), 1)) * RAD_TO_DEG,
  );
}
