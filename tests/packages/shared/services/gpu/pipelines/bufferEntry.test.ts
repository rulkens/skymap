import { expect, it } from 'vitest';

import { bufferEntry } from '../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';

it('bufferEntry builds the layout entry WebGPU expects', () => {
  expect(bufferEntry(3, 2, 'read-only-storage')).toEqual({
    binding: 3,
    visibility: 2,
    buffer: { type: 'read-only-storage' },
  });
});
