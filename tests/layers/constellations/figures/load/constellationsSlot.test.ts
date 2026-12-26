/** constellationsSlot — release frees the renderer's instance buffer. */

import { describe, expect, it, vi } from 'vitest';

import { createConstellationsSlot } from '../../../../../src/layers/constellations/figures/load/constellationsSlot';
import { createConstellationRenderer } from '../../../../../src/layers/constellations/figures/render/constellationRenderer';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';

vi.mock('../../../../../src/layers/constellations/figures/load/constellationsFetcher', () => ({
  constellationsFetcher: async () => ({
    version: 1,
    constellations: [
      {
        name: 'T',
        labelAnchorPc: [0, 0, 0],
        segments: [{ aPc: [1, 2, 3], aAppMag: 0, bPc: [4, 5, 6], bAppMag: 0 }],
      },
    ],
  }),
}));

describe('createConstellationsSlot', () => {
  it('release() frees the instance buffer', async () => {
    const renderer = createConstellationRenderer(fakeGpuDevice(), { targetFormat: 'rgba16float' });
    const slot = createConstellationsSlot(renderer);

    void slot.load();
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(renderer.resources.instances.current).not.toBeNull();
    slot.release();

    expect(renderer.resources.instances.current).toBeNull();
  });
});
