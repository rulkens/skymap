/**
 * The v2 glow takes the dust's full column through its view's extinction group, once per planned
 * composite: the row where its step samples it, the τ = 0 placeholder elsewhere.
 */
import { describe, expect, it, vi } from 'vitest';

import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { MilkyWayRuntime } from '../../../../../src/layers/milkyWay/@types/MilkyWayRuntime';
import type { FieldPlannerValue } from '../../../../../src/layers/milkyWay/field/host/@types/FieldPlannerValue';
import { milkyWayFieldPass } from '../../../../../src/layers/milkyWay/field/passes/milkyWayFieldPass';
import { milkyWayPlanner } from '../../../../../src/layers/milkyWay/frame';

const compositeDraw = vi.hoisted(() => vi.fn());
vi.mock(
  '../../../../../src/services/gpu/renderers/upsample/render/draw/drawExtinctedUpsample',
  () => ({ drawExtinctedUpsample: compositeDraw }),
);
vi.mock('../../../../../src/services/gpu/renderers/extinction/utils/extinctionBindGroup', () => ({
  extinctionBindGroup: (_: unknown, view: SlabView, extinction: unknown) => ({
    view,
    extinction,
  }),
}));

describe('milkyWayFieldPass', () => {
  it('composites every planned target through its view’s extinction group at the frame’s reddening law', () => {
    const runtime = { extinction: {}, extinctedUpsample: {} } as unknown as MilkyWayRuntime;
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
    const view = {} as SlabView;
    const state = { settings: { extinction: { rv: 3.6, redness: 1 } } } as unknown as PassState;
    const pass = {} as GPURenderPassEncoder;

    const renderers = { extinctedUpsample: {}, extinction: {} };

    milkyWayFieldPass(runtime, milkyWayPlanner(runtime)).draw(
      pass,
      view,
      ctx,
      state,
      renderers as never,
      1,
    );

    const law = { view, extinction: { rv: 3.6, redness: 1 } };
    expect(compositeDraw.mock.calls).toEqual([
      [pass, renderers.extinctedUpsample, rowView('mw-field-field'), law],
      [pass, renderers.extinctedUpsample, rowView('mw-field-shells'), law],
    ]);
  });
});
