import { describe, expect, it, vi } from 'vitest';
import { fakeGpuDevice } from '../../../helpers/gpu/fakeGpuDevice';
import { createResource } from '../../../../src/services/gpu/resources/createResource';
import { ensureBufferBytes } from '../../../../src/services/gpu/resources/ensureBufferBytes';
import { growableBuffer } from '../../../../src/services/gpu/resources/growableBuffer';

describe('ensureBufferBytes', () => {
  it('keeps the buffer while it fits, else doubles it and frees the old one', () => {
    const device = fakeGpuDevice();
    const growable = createResource(device, growableBuffer('g', 100));
    const first = growable.buffer;
    expect(ensureBufferBytes(device, growable, 100)).toBe(first);
    const destroy = vi.spyOn(first, 'destroy');
    const grown = ensureBufferBytes(device, growable, 250);
    expect(grown).not.toBe(first);
    expect(grown.size).toBe(400);
    expect(growable.buffer).toBe(grown);
    expect(destroy).toHaveBeenCalledTimes(1);
  });
});
