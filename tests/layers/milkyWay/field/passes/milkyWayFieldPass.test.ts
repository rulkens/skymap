/**
 * The v2 glow takes the dust's full column once per planned composite where its step sampled a
 * row, and the plain additive upsample, with no extinction group, where it did not.
 */
import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { MilkyWayRuntime } from '../../../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../../../../../src/layers/milkyWay/field/host/@types/FieldPlannerValue';
import { milkyWayFieldPass } from '../../../../../src/layers/milkyWay/field/passes/milkyWayFieldPass';
import { milkyWayPlanner } from '../../../../../src/layers/milkyWay/frame';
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

describe('milkyWayFieldPass', () => {
  const runtime = {} as unknown as MilkyWayRuntime;
  const value: FieldPlannerValue = {
    tuning: {} as never,
    input: {} as never,
    plan: {
      encodes: ['dustMap', 'field', 'shells'],
      composites: ['field', 'shells'],
      youngDiscFade: 1,
    },
  };
  const rowViews = new Map<string, GPUTextureView>();
  const rowView = (id: string): GPUTextureView => {
    if (!rowViews.has(id)) rowViews.set(id, { id } as unknown as GPUTextureView);
    return rowViews.get(id)!;
  };
  const ctx = {
    id: 'main',
    snapshot: {
      plans: { get: () => value },
      renderTargets: {
        viewOf: rowView,
        layerViewOf: (id: string, layer: number) => rowView(`${id}:${layer}`),
        sizeOf: () => ({ width: 1, height: 1 }),
      },
    },
  } as unknown as FrameView;
  const state = { settings: { extinction: { rv: 3.6, redness: 1 } } } as unknown as PassState;
  const pass = {} as GPURenderPassEncoder;
  const renderers = { extinctedUpsample: {}, upsample: {} };

  function draw(row: GPUTextureView | null) {
    extinctedDraw.mockClear();
    plainDraw.mockClear();
    milkyWayFieldPass(runtime, milkyWayPlanner(runtime)).draw({
      pass,
      ctx,
      state,
      renderers,
      fade: 1,
      sampled: { [EXTINCTION_TARGET_ID]: row },
    } as never);
  }

  it('composites every planned target through the extincted upsample with this view’s row', () => {
    const row = {} as GPUTextureView;
    draw(row);

    const input = { row, kRgb: stretchExtinctionChroma(dustExtinctionRgb(3.6), 1) };
    expect(extinctedDraw.mock.calls).toEqual([
      [pass, renderers.extinctedUpsample, rowView('mw-field-field'), input],
      [pass, renderers.extinctedUpsample, rowView('mw-field-shells'), input],
    ]);
    expect(plainDraw).not.toHaveBeenCalled();
  });

  it('composites every planned target through the plain upsample where the dust drew no row', () => {
    draw(null);

    expect(plainDraw.mock.calls).toEqual([
      [pass, renderers.upsample, rowView('mw-field-field')],
      [pass, renderers.upsample, rowView('mw-field-shells')],
    ]);
    expect(extinctedDraw).not.toHaveBeenCalled();
  });
});
