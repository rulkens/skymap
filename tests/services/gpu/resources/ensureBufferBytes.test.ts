import { storageBuffer } from '../../../../src/services/gpu/resources/storageBuffer';
import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { ensureBufferBytes } from '../../../../src/services/gpu/resources/ensureBufferBytes';

describe('ensureBufferBytes', () => {
  it('keeps the buffer while it fits, else doubles it and frees the old one', () => {
    const device = fakeGpuDevice();
    const slot = createResource(
      device,
      storageBuffer({ resizable: true, initialBytes: 100 }),
      'test.slot',
    );
    const first = ensureBufferBytes(device, slot, 100);
    expect(ensureBufferBytes(device, slot, 100)).toBe(first);
    const destroy = vi.spyOn(first, 'destroy');
    const grown = ensureBufferBytes(device, slot, 250);
    expect(grown).not.toBe(first);
    expect(grown.size).toBe(400);
    expect(slot.current).toBe(grown);
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
