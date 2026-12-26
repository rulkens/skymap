import { fake } from '../../../../helpers/fake';
/**
 * labelsPass — enable gate + the coverage-view thread-through (Task 12).
 *
 * `draw` occludes captions per-pixel behind an opaque body by sampling
 * 'foreground:0's COLOUR view (its alpha, via lib/sceneDepth.wesl) for
 * coverage — each painter-chain row clears its own depth (spec §7.3), so the
 * depth buffer cannot back that test. Its depth comes from the step's own
 * `sampledDepth` prop, never a `depthViewOf` lookup here. This is the
 * cross-file contract the checklist calls for: it fails if the layer is ever
 * pointed back at `depthViewOf`, or if the joint stops reaching `draw`.
 */

import { describe, it, expect, vi } from 'vitest';

vi.mock('../../../../../src/services/gpu/renderers/labels/render/draw/drawLabels', () => ({
  drawLabels: vi.fn(),
}));

import { labelsPass } from '../../../../../src/services/engine/frame/passes/labelsPass';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { SampledDepth } from '../../../../../src/@types/engine/frame/SampledDepth';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { LabelRecordView } from '../../../../../src/@types/rendering/LabelRecordView';
import type { LabelRenderer } from '../../../../../src/services/gpu/renderers/labels/@types/LabelRenderer';
import { drawLabels } from '../../../../../src/services/gpu/renderers/labels/render/draw/drawLabels';
import { COSMO, NEAR0 } from '../../../../../src/services/engine/frame/slabs';

const labelsCosmoPass = labelsPass({
  name: 'labels-cosmo',
  slab: COSMO,
  renderer: 'labelRendererCosmo',
  pickRenderer: 'labelPickRendererCosmo',
});

const PASS_STUB = { draw: vi.fn() } as unknown as GPURenderPassEncoder;
// A null row leaves the depth frame unresolved, so the joint must carry the
// far placeholder — never the sampled view.
const SAMPLED_DEPTH_VIEW = {} as GPUTextureView;
const FAR_DEPTH_VIEW = {} as GPUTextureView;
const VIEW_STUB = fake<SlabView>({
  vp: new Float32Array(16),
  viewportPx: [1280, 720],
});
const SAMPLED_DEPTH: SampledDepth = { view: SAMPLED_DEPTH_VIEW, row: null };

function makeRenderer(): LabelRenderer {
  return fake<LabelRenderer>({ label: 'labelRenderer' });
}

// What the director remembers of its last frame; the draw passes it on.
const VIEW_RECORDS = fake<LabelRecordView>({ projection: { sizePx: [1280, 720] } });

function makeState(renderer: LabelRenderer | null, recordCount = 0): EngineState {
  const director = {
    row: { slab: COSMO },
    idle: false,
    records: { count: recordCount },
    frame: {},
    view: VIEW_RECORDS,
  };
  return fake<EngineState>({
    gpu: { labelRendererCosmo: renderer },
    subsystems: { labelDirectors: [director] },
  });
}

function makeCtx(
  renderedTargets: ReadonlySet<string>,
  viewOf: (id: string) => GPUTextureView,
  depthViewOf: (id: string) => GPUTextureView,
): FrameView {
  return fake<FrameView>({
    snapshot: {
      renderTargets: {
        viewOf,
        depthViewOf,
        farDepthView: () => FAR_DEPTH_VIEW,
      } as unknown as FrameView['snapshot']['renderTargets'],
      renderedTargets,
    },
  });
}

describe('labelsPass.enabled', () => {
  it('is false while the director holds no records, true otherwise', () => {
    const ctx = makeCtx(new Set(), vi.fn(), vi.fn());
    expect(
      labelsCosmoPass.enabled({
        state: makeState(makeRenderer(), 0),
        ctx,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
    expect(
      labelsCosmoPass.enabled({
        state: makeState(makeRenderer(), 3),
        ctx,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(true);
    expect(
      labelsCosmoPass.enabled({
        state: makeState(null, 3),
        ctx,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('follows the director each call: closed while idle, open again when it shows', () => {
    const ctx = makeCtx(new Set(), vi.fn(), vi.fn());
    const state = makeState(makeRenderer(), 2);
    const director = state.subsystems.labelDirectors[0] as { idle: boolean };
    director.idle = true;
    expect(labelsCosmoPass.enabled({ state, ctx, view: VIEW_STUB, sampledDepth: null })).toBe(
      false,
    );
    director.idle = false;
    expect(labelsCosmoPass.enabled({ state, ctx, view: VIEW_STUB, sampledDepth: null })).toBe(true);
  });

  it("reads its own row's renderer and director, not another row's", () => {
    const near = labelsPass({
      name: 'labels-near',
      slab: NEAR0,
      renderer: 'labelRendererNear',
      pickRenderer: 'labelPickRendererNear',
    });
    const ctx = makeCtx(new Set(), vi.fn(), vi.fn());
    expect(
      near.enabled({
        state: makeState(makeRenderer(), 3),
        ctx,
        view: VIEW_STUB,
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('labelsPass.draw', () => {
  it("passes the foreground:0 colour view (not a depthViewOf lookup) in draw's joint when the body pass ran", () => {
    const renderer = makeRenderer();
    const sentinelColorView = {} as GPUTextureView;
    const viewOf = vi.fn<(id: string) => GPUTextureView>(() => sentinelColorView);
    const depthViewOf = vi.fn<(id: string) => GPUTextureView>(() => ({}) as GPUTextureView);
    const ctx = makeCtx(new Set(['foreground:0']), viewOf, depthViewOf);

    labelsCosmoPass.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx,
      state: makeState(renderer, 1),
      renderers: {
        labels: renderer,
      } as never,
      sampledDepth: SAMPLED_DEPTH,
      sampled: { 'dome-occlusion': null },
    });

    expect(viewOf).toHaveBeenCalledWith('foreground:0');
    expect(depthViewOf).not.toHaveBeenCalled();
    expect(drawLabels).toHaveBeenCalledWith(PASS_STUB, renderer, { count: 1 }, VIEW_RECORDS, {
      kind: 'sampled-depth',
      colorView: sentinelColorView,
      depthView: FAR_DEPTH_VIEW,
      frame: null,
    });
  });

  it('passes undefined when the body pass did NOT run this frame (stale/uninitialised colour)', () => {
    const renderer = makeRenderer();
    const viewOf = vi.fn<(id: string) => GPUTextureView>(() => ({}) as GPUTextureView);
    const ctx = makeCtx(new Set<string>(), viewOf, vi.fn());

    labelsCosmoPass.draw({
      pass: PASS_STUB,
      view: VIEW_STUB,
      ctx,
      state: makeState(renderer, 1),
      renderers: {
        labels: renderer,
      } as never,
      sampledDepth: SAMPLED_DEPTH,
      sampled: { 'dome-occlusion': null },
    });

    expect(viewOf).not.toHaveBeenCalled();
    expect(vi.mocked(drawLabels).mock.calls.at(-1)![4]).toBeUndefined();
  });
});
