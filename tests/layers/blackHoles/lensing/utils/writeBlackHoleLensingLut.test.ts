import { describe, expect, it } from 'vitest';

import { writeBlackHoleLensingLut } from '../../../../../src/layers/blackHoles/lensing/utils/writeBlackHoleLensingLut';
import { CAPTURE_SENTINEL_RAD } from '../../../../../src/layers/blackHoles/lensing/data/blackHoleLensingLut.constants';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';

describe('writeBlackHoleLensingLut', () => {
  it('uploads captured (Infinity) samples as the finite sentinel and leaves the rest alone', () => {
    const device = fakeGpuDevice();
    const texture = device.createTexture({ size: [3, 1], format: 'r32float', usage: 0 });
    writeBlackHoleLensingLut(device, texture, {
      samples: new Float32Array([Infinity, 0.5, 2]),
      minImpactParamRs: 1,
      maxImpactParamRs: 2,
    });
    const written = device.calls.writeTexture[0]!.data as Float32Array;
    expect(Array.from(written)).toEqual([CAPTURE_SENTINEL_RAD, 0.5, 2]);
  });
});
