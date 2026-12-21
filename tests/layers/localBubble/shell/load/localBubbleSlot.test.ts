/**
 * localBubbleSlot — checks the slot's `onRelease` actually frees the
 * renderer's GPU buffers (the inverse of its `commit`), driven through the
 * real slot machinery with a stubbed fetch.
 */

import { describe, expect, it, vi } from 'vitest';

import { createLocalBubbleSlot } from '../../../../../src/layers/localBubble/shell/load/localBubbleSlot';
import { encodeShellMesh } from '../../../../../src/layers/localBubble/shell/data/shellMeshFormat';
import { fakeGpuDevice } from '../../../../helpers/gpu/fakeGpuDevice';
import { createLocalBubbleRenderer } from '../../../../../src/layers/localBubble/shell/render/localBubbleRenderer';
import { useFetchMock } from '../../../../setup/fetchMock';
import type { LocalBubbleRenderer } from '../../../../../src/layers/localBubble/shell/@types/LocalBubbleRenderer';

const fetch = useFetchMock();

function fixtureBuffer(): ArrayBuffer {
  return encodeShellMesh({
    dtype: 'f32',
    frame: 'galactic',
    centrePc: [0, 0, 0],
    positions: new Float32Array([0, 0, 300, 1]),
    normals: new Float32Array([0, 0, 1, 0]),
    indices: new Uint32Array([0, 0, 0]),
  });
}

function makeRenderer(): LocalBubbleRenderer {
  return createLocalBubbleRenderer(fakeGpuDevice(), { targetFormat: 'rgba16float' });
}

describe('createLocalBubbleSlot', () => {
  it('release() frees the renderer buffers via onRelease', async () => {
    fetch.mock.mockResolvedValue(new Response(fixtureBuffer(), { status: 200 }));
    const renderer = makeRenderer();
    const slot = createLocalBubbleSlot(renderer);

    slot.load();
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(renderer.resources.indices.current).not.toBeNull();

    slot.release();
    expect(renderer.resources.indices.current).toBeNull();
  });
});
