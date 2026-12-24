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
import { SCENE } from '../../../../../src/data/rendering/frameSections';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget.constants';
import { dustExtinctionRgb } from '../../../../../src/utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../../src/utils/rendering/stretchExtinctionChroma';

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
const ctx = {
  id: 'main',
  snapshot: {
    renderTargets: { viewOf: (id: string) => (id === 'mw-aggregate' ? aggregateView : null) },
  },
} as unknown as FrameView;
const extinction: ExtinctionSettings = { rv: 3.6, redness: 1.5 };
const state = { settings: { extinction } } as unknown as PassState;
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
      kRgb: stretchExtinctionChroma(dustExtinctionRgb(3.6), 1.5),
    });
    expect(plainDraw).not.toHaveBeenCalled();
  });

  it('draws the plain upsample, with no extinction, where the dust drew no row', () => {
    draw(null);

    expect(plainDraw).toHaveBeenCalledWith(pass, renderers.upsample, aggregateView);
    expect(extinctedDraw).not.toHaveBeenCalled();
  });

  it('samples the extinction row, on the step beside the v2 composite', () => {
    const step = SCENE.steps.find(
      (s) => s.kind === 'render' && s.passes.includes('milky-way-upsample'),
    );
    expect(step?.kind === 'render' && step.passes).toContain('milky-way-field');
    expect(milkyWayUpsamplePass({} as MilkyWayRuntime).samples).toContain(EXTINCTION_TARGET_ID);
  });
});
