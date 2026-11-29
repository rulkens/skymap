import { describe, expect, it } from 'vitest';
import { createGpuPassTimer } from '../../../src/render/createGpuPassTimer';

// GPUBufferUsage is a browser global the timer reads when it makes its buffers.
Object.assign(globalThis, {
  GPUBufferUsage: { QUERY_RESOLVE: 1, COPY_SRC: 2, MAP_READ: 4, COPY_DST: 8 },
});

function fakeDevice(scopeErrors: readonly (object | null)[]): GPUDevice {
  const pending = [...scopeErrors];
  return {
    features: new Set(['timestamp-query']),
    pushErrorScope: () => {},
    popErrorScope: () => Promise.resolve(pending.pop() ?? null),
    createQuerySet: () => ({}),
    createBuffer: () => ({}),
  } as unknown as GPUDevice;
}

describe('createGpuPassTimer', () => {
  it('is null when the device cannot make the query set, so no pass names an invalid one', async () => {
    expect(
      await createGpuPassTimer(fakeDevice([null, null, { message: 'no sample buffer' }])),
    ).toBe(null);
  });

  it('times the pass when the query set is made', async () => {
    const timer = await createGpuPassTimer(fakeDevice([null, null, null]));
    expect(timer?.timestampWrites.endOfPassWriteIndex).toBe(1);
  });
});
