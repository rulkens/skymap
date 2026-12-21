import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import type { SatelliteSweep } from '../../sweep/@types/SatelliteSweep';
import { writeVertices } from '../../../../utils/gpu/writeVertices';
import { columnsFor } from '../../../../services/gpu/resources/columnsFor';
import { ensureBufferBytes } from '../../../../services/gpu/resources/ensureBufferBytes';
import { SATELLITE_INSTANCE_VERTEX_LAYOUT } from '../render/layouts/satelliteInstanceVertexLayout';
import { liveSatelliteCount } from './liveSatelliteCount';

/** Packs the valid satellites of `sweep` densely into the renderer's instance buffer (grown when too small). */
export function uploadSatelliteSweep(
  points: SatellitePointRenderer,
  sweep: SatelliteSweep,
  classCode: Uint8Array,
  profileCode: Uint8Array,
): void {
  const { device, resources } = points;
  const live = liveSatelliteCount(sweep);
  const columns = columnsFor(device, resources.columns, live);
  let at = 0;
  for (let k = 0; k < sweep.valid.length; k++) {
    if (sweep.valid[k] === 0) continue;
    columns.posKm.set(sweep.posKm.subarray(3 * k, 3 * k + 3), 3 * at);
    columns.velKmS.set(sweep.velKmS.subarray(3 * k, 3 * k + 3), 3 * at);
    columns.catalogIndex[at] = k;
    columns.classCode[at] = classCode[k]!;
    columns.profileCode[at] = profileCode[k]!;
    at++;
  }
  const layout = SATELLITE_INSTANCE_VERTEX_LAYOUT;
  const instances = ensureBufferBytes(device, resources.instances, live * layout.arrayStride);
  writeVertices(device, instances, layout, columns, live);
}
