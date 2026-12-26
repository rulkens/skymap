import { fake } from '../../../helpers/fake';
/**
 * finishCubemapCapture — a probe capture that beat the prefilter compile must
 * stay owed: the mesh fragment samples the cube by mip, so a skipped prefilter
 * left to the 2 s refresh interval shows an unfiltered cube. A sky row whose
 * faces drew past a compiling row stays owed too: its bake record would
 * otherwise read the incomplete cube as current until a settings write.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

const { readyMock, prefilterMock } = vi.hoisted(() => ({
  readyMock: vi.fn(),
  prefilterMock: vi.fn(),
}));
vi.mock('../../../../packages/shared/src/services/gpu/pipelines/pipelineReady', () => ({
  pipelineReady: readyMock,
}));
vi.mock('../../../../src/services/gpu/lib/prefilterCubeGgx', () => ({
  prefilterCubeGgx: prefilterMock,
}));
vi.mock('../../../../src/services/engine/frame/subjectProbe', () => ({
  subjectProbe: () => ({ cube: 'cube' }),
}));

import { finishCubemapCapture } from '../../../../src/services/engine/frame/finishCubemapCapture';
import { makeCubemapCaptureRuntimes } from '../../../helpers/engine/makeCubemapCaptureRuntimes';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';

function stateWithSubject(): EngineState {
  const cubemapCaptures = makeCubemapCaptureRuntimes();
  cubemapCaptures.probe.subject = 'hubble';
  cubemapCaptures.probe.refreshedAtMs.set('hubble', 100_000);
  return fake<EngineState>({ cubemapCaptures });
}

describe('finishCubemapCapture (probe)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('filters the cube and keeps the refresh stamp once the pipeline is ready', () => {
    readyMock.mockReturnValue(true);
    const state = stateWithSubject();
    finishCubemapCapture('probe', state, {} as GPUDevice, false);
    expect(prefilterMock).toHaveBeenCalledTimes(1);
    expect(state.cubemapCaptures.probe.refreshedAtMs.has('hubble')).toBe(true);
  });

  it('owes the capture again while the prefilter pipeline is still compiling', () => {
    readyMock.mockReturnValue(false);
    const state = stateWithSubject();
    finishCubemapCapture('probe', state, {} as GPUDevice, false);
    expect(prefilterMock).not.toHaveBeenCalled();
    expect(state.cubemapCaptures.probe.refreshedAtMs.has('hubble')).toBe(false);
  });

  it('owes the capture again when a face drew with a row still compiling', () => {
    readyMock.mockReturnValue(true);
    const state = stateWithSubject();
    finishCubemapCapture('probe', state, {} as GPUDevice, true);
    expect(state.cubemapCaptures.probe.refreshedAtMs.has('hubble')).toBe(false);
  });
});

describe('finishCubemapCapture (sky)', () => {
  const baked = () => {
    const cubemapCaptures = makeCubemapCaptureRuntimes({
      sgrAStar: { bakedSettings: {} as never, bakedContentVersion: 3, lastBakeAtMs: 900 },
    });
    return fake<EngineState>({ cubemapCaptures });
  };

  it('keeps the bake record of a sky row whose faces all drew', () => {
    const state = baked();
    finishCubemapCapture('sgrAStar', state, {} as GPUDevice, false);
    expect(state.cubemapCaptures.sgrAStar.bakedSettings).not.toBeNull();
  });

  it('forgets the bake record when a face drew with a row still compiling', () => {
    const state = baked();
    finishCubemapCapture('sgrAStar', state, {} as GPUDevice, true);
    expect(state.cubemapCaptures.sgrAStar).toMatchObject({
      bakedSettings: null,
      bakedContentVersion: null,
      lastBakeAtMs: null,
    });
  });
});
