/** flowFieldSlot — a commit uploads the cube and a release frees the velocity texture. */

import { describe, expect, it, vi } from 'vitest';

import { createFlowFieldSlot } from '../../../../../src/layers/flow/streamlines/load/flowFieldSlot';
import { clearFlowField } from '../../../../../src/layers/flow/streamlines/utils/clearFlowField';
import { uploadFlowField } from '../../../../../src/layers/flow/streamlines/utils/uploadFlowField';
import type { FlowFieldRenderer } from '../../../../../src/layers/flow/streamlines/@types/FlowFieldRenderer';
import type { FlowSim } from '../../../../../src/layers/flow/streamlines/@types/FlowSim';

vi.mock('../../../../../src/layers/flow/streamlines/load/flowFieldFetcher', () => ({
  flowFieldFetcher: async () => ({ dims: [1, 1, 1] }),
}));
vi.mock('../../../../../src/layers/flow/streamlines/utils/uploadFlowField', () => ({
  uploadFlowField: vi.fn(),
}));
vi.mock('../../../../../src/layers/flow/streamlines/utils/clearFlowField', () => ({
  clearFlowField: vi.fn(),
}));

describe('createFlowFieldSlot', () => {
  it('commits into the renderer and release() clears it', async () => {
    vi.spyOn(console, 'log').mockImplementation(() => {});
    const renderer = {} as FlowFieldRenderer;
    const sim = {} as FlowSim;
    const slot = createFlowFieldSlot(renderer, sim);

    void slot.load();
    await vi.waitFor(() => expect(slot.state().kind).toBe('ready'));
    expect(uploadFlowField).toHaveBeenCalledWith(renderer, sim, { dims: [1, 1, 1] });
    slot.release();

    expect(clearFlowField).toHaveBeenCalledTimes(1);
    expect(clearFlowField).toHaveBeenCalledWith(renderer);
  });
});
