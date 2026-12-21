/** filamentSlot — release frees the renderer's instance buffer. */

import { describe, expect, it, vi } from 'vitest';

import { createFilamentSlot } from '../../../../../src/layers/cosmicWebFilaments/filaments/load/filamentSlot';
import { createFilamentRenderer } from '../../../../../src/layers/cosmicWebFilaments/filaments/render/filamentRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';

vi.mock('../../../../../src/layers/cosmicWebFilaments/filaments/load/filamentFetcher', () => ({
  filamentFetcher: async () => ({
    vertexCount: 2,
    stripCount: 1,
    vertices: new Float32Array(8),
    stripOffsets: new Uint32Array([0, 2]),
  }),
}));

describe('createFilamentSlot', () => {
  it('release() frees the segment buffer', async () => {
    const renderer = createFilamentRenderer(fakeGpuDevice(), { targetFormat: 'rgba16float' });
    const slot = createFilamentSlot(renderer);

    void slot.load({ small: false });
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(renderer.resources.segments.current).not.toBeNull();
    slot.release();

    expect(renderer.resources.segments.current).toBeNull();
  });
});
