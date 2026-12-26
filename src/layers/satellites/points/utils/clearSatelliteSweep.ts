import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import { clearBuffer } from '../../../../services/gpu/resources/clearBuffer';

/** Frees the instance buffer; the dots draw nothing until the next upload. */
export function clearSatelliteSweep(points: SatellitePointRenderer): void {
  clearBuffer(points.resources.instances);
}
