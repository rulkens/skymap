/**
 * starAggregatesPass — the survey-star AGGREGATE stream into the half-res
 * offscreen. The cut is taken on the GPU; here we pin the pass's own choices:
 * the stream tag and the destination-sized viewport.
 */

import { describe, it, expect, vi } from 'vitest';

import { starAggregatesPass } from '../../../../../src/layers/starCatalog/survey/passes/starAggregatesPass';
import { ZERO_FOCUS } from '../../../../../src/services/engine/subsystems/recedingFocusSubsystem';
import { makeSlab } from '../../../../fixtures/makeSlab';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { StarCatalogRuntime } from '../../../../../src/layers/starCatalog/@types/StarCatalogRuntime';
import type { StarCatalogCutDrawArgs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarCutInputs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCutInputs';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget.constants';
import { dustExtinctionRgb } from '../../../../../src/utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../../src/utils/rendering/stretchExtinctionChroma';

// The star entry's handed value with every catalog fully faded in.
const ALL_ON = { famousStar: 1, gaiaStars: 1, sStar: 1, sun: 1 } as const;

// The stream draw is the renderer's (`starCatalogRenderer.viewSlot.test.ts`); here it is a spy.
const drawCut = vi.hoisted(() => vi.fn());
vi.mock('../../../../../src/layers/starCatalog/survey/render/draw/drawStarCutStream', () => ({
  drawStarCutStream: drawCut,
}));

vi.mock('../../../../../src/layers/starCatalog/octreeCut/utils/submitStarCaptureCut', () => ({
  submitStarCaptureCut: vi.fn(),
}));

const SURVEY = {};
const RENDERERS = { survey: SURVEY } as never;

const PASS_STUB = {} as unknown as GPURenderPassEncoder;

// The pass reads its viewport via `sizeOf('star-aggregates')`; a capture draw's
// ctx IS the synthetic face camera whose `canvasSize` is the face, and `sizeOf`
// has no row for it — a pass reaching for the target there would throw.
function makeCtx(capture = false): FrameView {
  return {
    snapshot: {
      nowMs: 0,
      focus: ZERO_FOCUS,
      renderTargets: {
        sizeOf: (id: string) => {
          if (id === 'star-aggregates') return { width: 640, height: 360 };
          throw new Error(`fixture renderTargets: no size for '${id}'`);
        },
      },
    },
    drawCamPos: [0, 0, 0],
    drawPxPerRad: 600,
    viewSlot: capture ? 1 : 0,
    viewKind: capture ? 'capture' : 'frame',
    canvasSize: capture ? { width: 256, height: 256 } : { width: 1280, height: 720 },
  } as unknown as FrameView;
}

const FRAME: StarCutInputs = {
  cut: {
    originMpc: [0, 0, 0],
    planes: new Float32Array(24),
    refineThreshold: 0.05,
    worldSpread: 1,
    leafMarginRad: 0.001,
    sources: [{ source: 'gaiaStars', opacity: 1, drawBudget: 100 }],
  },
  nowMs: 0,
  sizePx: 2.5,
  brightness: 1,
  glowOverlap: 1,
  aggregateIntensityCap: 0.06,
};

const EXTINCTION_ROW = {} as GPUTextureView;

function makeRuntime() {
  drawCut.mockClear();
  return {
    runtime: { surveys: new Map(), frameCut: { inputs: FRAME } } as unknown as StarCatalogRuntime,
    drawCut,
  };
}

function makeNear0View(): SlabView {
  return {
    slab: makeSlab(),
    vp: new Float32Array(16),
    camPos: [0, 0, 0],
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

const STATE = { settings: { extinction: { rv: 3.1, redness: 1 } } } as unknown as PassState;

describe('starAggregatesPass', () => {
  it('records the AGGREGATE stream, sized to the half-res offscreen without mutating the shared view', () => {
    const { runtime, drawCut } = makeRuntime();
    const view = makeNear0View();
    starAggregatesPass(runtime).draw!({
      pass: PASS_STUB,
      view,
      ctx: makeCtx(),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: { [EXTINCTION_TARGET_ID]: EXTINCTION_ROW },
      sampledDepth: null,
    });

    const args = drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs;
    expect(args.stream).toBe('aggregate');
    expect(args.viewportPx).toEqual([640, 360]);
    // Half the rows over the same frustum: half the pixels per radian.
    expect(args.pxPerRad).toBe(300);
    // One SlabView is shared by every layer in the render step.
    expect(view.viewportPx).toEqual([1280, 720]);
    expect(args.extinction).toEqual({
      row: EXTINCTION_ROW,
      kRgb: stretchExtinctionChroma(dustExtinctionRgb(3.1), 1),
    });
  });

  it('draws plain, with no extinction, where the dust drew no row', () => {
    const { runtime, drawCut } = makeRuntime();
    starAggregatesPass(runtime).draw!({
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: makeCtx(),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: { [EXTINCTION_TARGET_ID]: null },
      sampledDepth: null,
    });
    expect((drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs).extinction).toBeNull();
  });

  it('sizes against the capture face during a capture draw', () => {
    const { runtime, drawCut } = makeRuntime();
    starAggregatesPass(runtime).draw!({
      pass: PASS_STUB,
      view: makeNear0View(),
      ctx: makeCtx(true),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });
    expect((drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs).viewportPx).toEqual([256, 256]);
    expect((drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs).pxPerRad).toBe(600);
  });
});
