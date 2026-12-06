/**
 * The v1 glow takes the dust's full column through its view's extinction group: the row where
 * its step samples it, the τ = 0 placeholder elsewhere (`createExtinctionBinding`), which leaves
 * the glow bit for bit.
 */
import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { MilkyWayRuntime } from '../../../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import { milkyWayUpsamplePass } from '../../../../../src/layers/milkyWay/cloud/passes/milkyWayUpsamplePass';
import { SCENE } from '../../../../../src/data/rendering/frameSections';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget';
import { extinctionKRgb } from '../../../../../src/utils/rendering/extinctionKRgb';
import { extinctionTauColumn } from '../../../../helpers/extinction/extinctionWgslPort';

const f32 = Math.fround;

describe('milkyWayUpsamplePass', () => {
  it('composites the glow through its view’s extinction group at the frame’s R_V', () => {
    const aggregateView = {} as GPUTextureView;
    const draw = vi.fn();
    const runtime = {
      extinction: { bindGroupFor: (view: SlabView, rv: number) => ({ view, rv }) },
      extinctedUpsample: { draw },
    } as unknown as MilkyWayRuntime;
    const ctx = {
      id: 'main',
      snapshot: {
        renderTargets: { viewOf: (id: string) => (id === 'mw-aggregate' ? aggregateView : null) },
      },
    } as unknown as FrameView;
    const view = {} as SlabView;
    const state = { settings: { extinction: { rv: 3.6 } } } as unknown as PassState;
    const pass = {} as GPURenderPassEncoder;

    milkyWayUpsamplePass(runtime).draw(pass, view, ctx, state, 1);

    expect(draw).toHaveBeenCalledWith(pass, aggregateView, { view, rv: 3.6 });
  });

  it('draws on a step that samples the extinction row, beside the v2 composite', () => {
    const step = SCENE.steps.find(
      (s) => s.kind === 'render' && s.passes.includes('milky-way-upsample'),
    );
    expect(step?.kind === 'render' && step.passes).toContain('milky-way-field');
    expect(step?.kind === 'render' && step.samples).toContain(EXTINCTION_TARGET_ID);
  });

  it.each([3.1, 5])('leaves the glow bit for bit under the placeholder (R_V %s)', (rv) => {
    const tau = extinctionTauColumn([0, 0, 0, 0]);
    const transmittance = extinctionKRgb(rv).map((k) => f32(Math.exp(f32(-tau * k))));
    expect(transmittance).toEqual([1, 1, 1]);
  });
});
