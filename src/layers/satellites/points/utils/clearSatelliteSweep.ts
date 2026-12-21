import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';

/** Frees the instance buffer; the dots draw nothing until the next upload. */
export function clearSatelliteSweep(points: SatellitePointRenderer): void {
  points.resources.instances.get('instances')?.destroy();
  points.resources.instances.delete('instances');
}
