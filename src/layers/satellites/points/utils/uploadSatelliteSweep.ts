import type { SatellitePointRenderer } from '../@types/SatellitePointRenderer';
import type { SatelliteSweep } from '../../sweep/@types/SatelliteSweep';
import { SATELLITE_INSTANCE_STRIDE } from '../data/satelliteInstanceLayout';
import { liveSatelliteCount } from './liveSatelliteCount';
import { gpuBuffer } from '../../../../services/gpu/resources/gpuBuffer';

/**
 * Packs the valid satellites of `sweep` densely into the renderer's instance buffer (grown
 * when too small). The instance stream is a vertex-input struct, which has no uniform or
 * storage layout to derive from, so its eight words are written by offset here.
 */
export function uploadSatelliteSweep(
  points: SatellitePointRenderer,
  sweep: SatelliteSweep,
  classCode: Uint8Array,
  profileCode: Uint8Array,
): void {
  const { device, resources } = points;
  const live = liveSatelliteCount(sweep);
  const floats = new Float32Array((Math.max(live, 1) * SATELLITE_INSTANCE_STRIDE) / 4);
  const words = new Uint32Array(floats.buffer);
  let at = 0;
  for (let k = 0; k < sweep.valid.length; k++) {
    if (sweep.valid[k] === 0) continue;
    floats.set(sweep.posKm.subarray(3 * k, 3 * k + 3), at);
    floats.set(sweep.velKmS.subarray(3 * k, 3 * k + 3), at + 3);
    words[at + 6] = k;
    words[at + 7] = classCode[k]!;
    words[at + 8] = profileCode[k]!;
    at += SATELLITE_INSTANCE_STRIDE / 4;
  }
  let buffer = resources.instances.get('instances');
  if (buffer === undefined || buffer.size < floats.byteLength) {
    buffer?.destroy();
    buffer = gpuBuffer(
      device,
      'satellite-points-instances',
      GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
      floats.byteLength,
    );
    resources.instances.set('instances', buffer);
  }
  device.queue.writeBuffer(buffer, 0, floats);
}
