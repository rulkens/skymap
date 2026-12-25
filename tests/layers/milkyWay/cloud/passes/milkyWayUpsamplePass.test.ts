import { fake } from '../../../../helpers/fake';
/**
 * The v1 glow takes the dust's full column where this view wrote a row, and the plain additive
 * upsample, with no extinction group, where it did not.
 */
import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { ExtinctionSettings } from '../../../../../src/@types/settings/ExtinctionSettings';
import type { MilkyWayRuntime } from '../../../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import { milkyWayUpsamplePass } from '../../../../../src/layers/milkyWay/cloud/passes/milkyWayUpsamplePass';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget.constants';

const extinctedDraw = vi.hoisted(() => vi.fn());
const plainDraw = vi.hoisted(() => vi.fn());
vi.mock(
  '../../../../../src/services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample',
  () => ({ drawExtinctedUpsample: extinctedDraw }),
);
vi.mock('../../../../../src/services/gpu/renderers/upsample/render/draw/drawUpsample', () => ({
  drawUpsample: plainDraw,
}));

const aggregateView = {} as GPUTextureView;
const ctx = fake<FrameView>({
  id: 'main',
  snapshot: {
    renderTargets: {
      viewOf: (id: string) => (id === 'mw-aggregate' ? aggregateView : fake<GPUTextureView>({})),
    },
  },
});
const extinction: ExtinctionSettings = { rv: 3.6, redness: 1.5 };
const state = fake<PassState>({ settings: { extinction } });
const pass = {} as GPURenderPassEncoder;
const renderers = { extinctedUpsample: {}, upsample: {} };

function draw(row: GPUTextureView | null) {
  extinctedDraw.mockClear();
  plainDraw.mockClear();
  milkyWayUpsamplePass({} as MilkyWayRuntime).draw!({
    pass,
    ctx,
    state,
    renderers,
    fade: 1,
    sampled: { [EXTINCTION_TARGET_ID]: row },
  } as never);
}

describe('milkyWayUpsamplePass', () => {
  it('draws the extincted upsample with this view’s row at the frame’s reddening law', () => {
    const row = {} as GPUTextureView;
    draw(row);

    expect(extinctedDraw).toHaveBeenCalledWith(pass, renderers.extinctedUpsample, aggregateView, {
      row,
      kRgb: expect.any(Array),
    });
    expect(plainDraw).not.toHaveBeenCalled();
  });

  it('draws the plain upsample, with no extinction, where the dust drew no row', () => {
    draw(null);

    expect(plainDraw).toHaveBeenCalledWith(pass, renderers.upsample, aggregateView);
    expect(extinctedDraw).not.toHaveBeenCalled();
  });
});
