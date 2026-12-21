import { describe, expect, it } from 'vitest';
import type { SatelliteSweep } from '../../../../../src/layers/satellites/sweep/@types/SatelliteSweep';
import { createSatellitePointRenderer } from '../../../../../src/layers/satellites/points/render/satellitePointRenderer';
import { uploadSatelliteSweep } from '../../../../../src/layers/satellites/points/utils/uploadSatelliteSweep';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';

describe('uploadSatelliteSweep', () => {
  it('packs the valid satellites densely, each keeping its catalog index', () => {
    const device = fakeGpuDevice();
    const points = createSatellitePointRenderer(device, { targetFormat: 'rgba16float' });
    const sweep: SatelliteSweep = {
      simMs: 0,
      posKm: Float32Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9]),
      velKmS: Float32Array.from([-1, -2, -3, -4, -5, -6, -7, -8, -9]),
      valid: Uint8Array.from([1, 0, 1]),
    };
    uploadSatelliteSweep(points, sweep, Uint8Array.from([5, 6, 7]), Uint8Array.from([8, 9, 10]));

    const write = device.calls.writeBuffer.at(-1)!;
    const bytes = new Uint8Array(write.bytes!);
    const words = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    expect(bytes.byteLength).toBe(2 * 36);
    // Record 1 is catalog object 2: pos, vel, then index, class, profile as u32.
    expect([0, 1, 2, 3, 4, 5].map((i) => words.getFloat32(36 + 4 * i, true))).toEqual([
      7, 8, 9, -7, -8, -9,
    ]);
    expect([6, 7, 8].map((i) => words.getUint32(36 + 4 * i, true))).toEqual([2, 7, 10]);
  });
});
