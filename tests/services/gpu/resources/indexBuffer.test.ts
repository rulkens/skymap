import { describe, expect, it } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { indexBuffer } from '../../../../src/services/gpu/resources/indexBuffer';

describe('indexBuffer (fixed)', () => {
  it('makes an INDEX | COPY_DST buffer of its size and writes `initial` once', () => {
    const device = fakeGpuDevice();
    const indices = new Uint32Array([0, 1, 2]);
    createResource(device, indexBuffer(16, indices), 'test.indices');

    expect(device.calls.createBuffer).toEqual([
      { label: 'test.indices', size: 16, usage: GPUBufferUsage.INDEX | GPUBufferUsage.COPY_DST },
    ]);
    expect(device.calls.writeBuffer).toHaveLength(1);
    expect(device.calls.writeBuffer[0]!.data).toBe(indices);
  });
});
