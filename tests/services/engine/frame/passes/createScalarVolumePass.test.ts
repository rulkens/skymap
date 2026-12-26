import { fake } from '../../../../helpers/fake';
/**
 * createScalarVolumePass tests — the shared factory behind a scalar-volume
 * raymarch ContentPass. `name` is forwarded verbatim from the row (trivial,
 * untested here); these tests cover the two things the factory computes
 * itself: the downscaled-viewport draw call and the liveness gate.
 */
import { describe, it, expect, vi } from 'vitest';

vi.mock(
  '../../../../../src/services/gpu/renderers/volumeField/render/draw/drawVolumeFields',
  () => ({
    drawVolumeFields: vi.fn(),
  }),
);
import type { Mat4 } from 'wgpu-matrix';

import { createScalarVolumePass } from '../../../../../src/services/engine/frame/passes/createScalarVolumePass';
import type { ScalarVolumePassRow } from '../../../../../src/@types/engine/frame/ScalarVolumePassRow';
import { drawVolumeFields } from '../../../../../src/services/gpu/renderers/volumeField/render/draw/drawVolumeFields';
import type { VolumeFieldRenderer } from '../../../../../src/services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { VolumeLevelsRenderer } from '../../../../../src/services/gpu/renderers/volumeField/@types/VolumeLevelsRenderer';
import type { VolumeFieldLiveness } from '../../../../../src/@types/rendering/VolumeFieldLiveness';
import type { VolumeFieldSettings } from '../../../../../src/@types/settings/VolumeFieldSettings';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';

type FieldId = 'mcpm';

/** Minimal FrameView whose 'test-target' sizeOf resolves to the fixture size. */
function makeCtx(): FrameView {
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      renderTargets: {
        sizeOf: vi.fn(() => ({ width: 100, height: 50 })),
      },
    },
    canvasSize: { width: 300, height: 150 },
    drawPxPerRad: 600,
  });
}

const VIEW_STUB = fake<SlabView>({
  vp: new Float32Array(16) as unknown as Mat4,
  camPos: [0, 0, 5],
});

const STATE_STUB = {} as EngineState;
const PASS_STUB = {} as GPURenderPassEncoder;

const RENDERER = fake<VolumeFieldRenderer>({ label: 'field' });
// The executor's ready record, as far as the mocked draw is concerned.
const DRAWN = { field: RENDERER } as never;
const LEVELS = fake<VolumeLevelsRenderer>({ label: 'levels' });

function makeRow(
  overrides: Partial<ScalarVolumePassRow<FieldId>> = {},
): ScalarVolumePassRow<FieldId> {
  return {
    name: 'test-volume',
    targetId: 'test-target',
    renderer: RENDERER,
    levels: LEVELS,
    liveness: () => null,
    levelsWanted: () => false,
    inputs: () => ({ jitterIndex: 0, steps: 128, weight: 1 }),
    ...overrides,
  };
}

const SETTINGS_STUB: VolumeFieldSettings = {
  enabled: true,
  intensity: 1,
  contrast: 1,
  densityScale: 1,
  paletteId: 'viridis' as VolumeFieldSettings['paletteId'],
  trim: 0,
  exposure: 1,
  showLevels: false,
};

const LIVENESS_STUB: VolumeFieldLiveness<FieldId> = {
  fields: [],
  settingsOf: () => SETTINGS_STUB,
  fadeOpacityOf: () => 1,
  regionOf: () => null,
};

describe('createScalarVolumePass', () => {
  it('draws with sizeOf(row.targetId) as the viewport and pxPerRad scaled by the target height', () => {
    const pass = createScalarVolumePass(makeRow({ liveness: () => LIVENESS_STUB }));

    pass.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx: makeCtx(),
      state: STATE_STUB,
      renderers: DRAWN,
      sampled: {},
      sampledDepth: null,
    });

    expect(drawVolumeFields).toHaveBeenCalledTimes(1);
    const args = vi.mocked(drawVolumeFields).mock.calls[0]![3];
    expect(args.viewportPx).toEqual([100, 50]);
    expect(args.pxPerRad).toBe(200); // 600 * (50 / 150)
  });

  it('declares the LEVELS twins only while a field shows levels', () => {
    const off = createScalarVolumePass(makeRow({ levelsWanted: () => false }));
    const on = createScalarVolumePass(makeRow({ levelsWanted: () => true }));
    const none = createScalarVolumePass(makeRow({ levels: undefined, levelsWanted: undefined }));
    expect(off.drawRenderers?.(STATE_STUB)).toEqual(DRAWN);
    expect(on.drawRenderers?.(STATE_STUB)).toEqual({ field: RENDERER, levels: LEVELS });
    expect(none.drawRenderers?.(STATE_STUB)).toEqual(DRAWN);
  });

  it('is disabled when liveness returns null, and draws nothing', () => {
    vi.mocked(drawVolumeFields).mockClear();
    const pass = createScalarVolumePass(makeRow({ liveness: () => null }));
    expect(
      pass.enabled({ state: STATE_STUB, ctx: makeCtx(), view: VIEW_STUB, sampledDepth: null }),
    ).toBe(false);
    pass.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx: makeCtx(),
      state: STATE_STUB,
      renderers: DRAWN,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawVolumeFields).not.toHaveBeenCalled();
  });

  it('is enabled when liveness is non-null', () => {
    const pass = createScalarVolumePass(makeRow({ liveness: () => LIVENESS_STUB }));
    expect(
      pass.enabled({ state: STATE_STUB, ctx: makeCtx(), view: VIEW_STUB, sampledDepth: null }),
    ).toBe(true);
  });
});
