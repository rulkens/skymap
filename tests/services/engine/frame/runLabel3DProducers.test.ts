import { fake } from '../../../helpers/fake';
/**
 * runLabel3DProducers — pins the walk to `state.label3DProducers`, the list
 * `createLayers` composes from Layers' world producers. Without this, a
 * Layer's world producer could land on state and never actually run.
 */
import { describe, it, expect, vi } from 'vitest';
import { uploadLabels3D } from '../../../../src/services/gpu/renderers/labels3d/utils/uploadLabels3D';
import { runLabel3DProducers } from '../../../../src/services/engine/frame/runLabel3DProducers';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../src/@types/engine/frame/FrameView';
import { STRONG_RECESSION } from '../../../../src/data/strongRecession';

vi.mock('../../../../src/services/gpu/renderers/labels3d/utils/uploadLabels3D', () => ({
  uploadLabels3D: vi.fn(() => 7),
}));

const ATLASES = { metricsByFont: {} };
const gpu = { label3DRenderer: {} };
const label3DAssets = (atlases: object | null = ATLASES) => ({
  fontAtlases: { slot: { current: () => atlases } },
});
const label3DSubsystems = () => ({ label3DGlyphs: { count: 0 } });

describe('runLabel3DProducers', () => {
  it('uploads nothing and counts no glyphs before the font atlases land', () => {
    vi.mocked(uploadLabels3D).mockClear();
    const state = {
      label3DProducers: [{ id: 'p', produceLabels3D: () => ({ labels: [{}], awake: false }) }],
      gpu,
      assets: label3DAssets(null),
      subsystems: label3DSubsystems(),
    } as unknown as EngineState;

    runLabel3DProducers(state, {} as FrameView);

    expect(uploadLabels3D).not.toHaveBeenCalled();
    expect(state.subsystems.label3DGlyphs.count).toBe(0);
  });

  it('walks state.label3DProducers, not the core constant', () => {
    const stubLabel = { id: 'stub-label' };
    const state = {
      label3DProducers: [
        {
          id: 'stub-producer',
          produceLabels3D: () => ({ labels: [stubLabel], awake: true }),
        },
      ],
      gpu,
      assets: label3DAssets(),
      subsystems: label3DSubsystems(),
    } as unknown as EngineState;

    const awake = runLabel3DProducers(state, {} as FrameView);

    expect(uploadLabels3D).toHaveBeenCalledWith(gpu.label3DRenderer, ATLASES, [stubLabel]);
    expect(state.subsystems.label3DGlyphs.count).toBe(7);
    expect(awake).toBe(true);
  });

  it("a world label recedes by its producer's entry", () => {
    const state = {
      label3DProducers: [
        {
          id: 'receding',
          label: 'fixture',
          produceLabels3D: () => ({ labels: [{ id: 'w', fadeAlpha: 0.5 }], awake: false }),
        },
      ],
      visibilityEntries: [{ label: 'fixture', cluster: 'fixture', recession: 'strong' }],
      gpu,
      assets: label3DAssets(),
      subsystems: label3DSubsystems(),
    } as unknown as EngineState;
    const ctx = fake<FrameView>({ snapshot: { focusBlend: 1, focusPickId: null } });

    runLabel3DProducers(state, ctx);

    expect(vi.mocked(uploadLabels3D).mock.lastCall![2][0]!.fadeAlpha).toBeCloseTo(
      0.5 * STRONG_RECESSION,
    );
  });
});
