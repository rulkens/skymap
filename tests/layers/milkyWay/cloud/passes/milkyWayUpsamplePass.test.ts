/**
 * The v1 glow takes the dust's full column through its view's extinction group: the row where
 * this view wrote it, the τ = 0 placeholder elsewhere (`extinctionBindGroup`), which leaves
 * the glow bit for bit.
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
import { extinctionTauColumn } from '../../../../helpers/extinction/extinctionWgslPort';

const f32 = Math.fround;

const upsampleDraw = vi.hoisted(() => vi.fn());
vi.mock(
  '../../../../../src/services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample',
  () => ({ drawExtinctedUpsample: upsampleDraw }),
);
vi.mock('../../../../../src/services/gpu/renderers/extinction/utils/extinctionBindGroup', () => ({
  extinctionBindGroup: (
    _: unknown,
    row: GPUTextureView | null,
    extinction: ExtinctionSettings,
  ) => ({
    row,
    extinction,
  }),
}));

describe('milkyWayUpsamplePass', () => {
  it('composites the glow through its view’s extinction group at the frame’s reddening law', () => {
    const aggregateView = {} as GPUTextureView;
    const runtime = {
      extinction: {},
      extinctedUpsample: {},
    } as unknown as MilkyWayRuntime;
    const ctx = {
      id: 'main',
      snapshot: {
        renderTargets: { viewOf: (id: string) => (id === 'mw-aggregate' ? aggregateView : null) },
      },
    } as unknown as FrameView;
    const row = {} as GPUTextureView;
    const extinction: ExtinctionSettings = { rv: 3.6, redness: 1.5 };
    const state = { settings: { extinction } } as unknown as PassState;
    const pass = {} as GPURenderPassEncoder;
    const renderers = { extinctedUpsample: {}, extinction: {} };

    milkyWayUpsamplePass(runtime).draw({
      pass,
      ctx,
      state,
      renderers,
      fade: 1,
      sampled: { [EXTINCTION_TARGET_ID]: row },
    } as never);

    expect(upsampleDraw).toHaveBeenCalledWith(pass, renderers.extinctedUpsample, aggregateView, {
      row,
      extinction,
    });
  });

  it('samples the extinction row, on the step beside the v2 composite', () => {
    const step = SCENE.steps.find(
      (s) => s.kind === 'render' && s.passes.includes('milky-way-upsample'),
    );
    expect(step?.kind === 'render' && step.passes).toContain('milky-way-field');
    expect(milkyWayUpsamplePass({} as MilkyWayRuntime).samples).toContain(EXTINCTION_TARGET_ID);
  });

  it.each([3.1, 5])('leaves the glow bit for bit under the placeholder (R_V %s)', (rv) => {
    const tau = extinctionTauColumn([0, 0, 0, 0]);
    const transmittance = dustExtinctionRgb(rv).map((k) => f32(Math.exp(f32(-tau * k))));
    expect(transmittance).toEqual([1, 1, 1]);
  });
});
