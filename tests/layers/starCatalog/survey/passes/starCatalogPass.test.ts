/**
 * starCatalogPass — the survey (Gaia bin) star LEAF content row. The cut is
 * taken on the GPU; here we pin the layer's own behaviour:
 *
 *   1. `enabled` delegates to `starCatalogVisible` — the handed value, which
 *      carries the entry's `survey` band (the far gate).
 *   2. `draw` records the LEAF stream of the frame cut for every source,
 *      handing the IDENTICAL cut-origin-rebased matrix to each `drawCut`
 *      (the shared-camera-uniform invariant).
 */

import { describe, it, expect, vi } from 'vitest';

import { starCatalogPass } from '../../../../../src/layers/starCatalog/survey/passes/starCatalogPass';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { ZERO_FOCUS } from '../../../../../src/services/engine/subsystems/recedingFocusSubsystem';
import { makeSlab } from '../../../../fixtures/makeSlab';
import { deriveBodyStates } from '../../../../../src/services/engine/frame/deriveBodyStates';
import { CONST_J2000 } from '../../../../../src/data/time/constJ2000';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { StarCatalogRuntime } from '../../../../../src/layers/starCatalog/@types/StarCatalogRuntime';
import type { Octree } from '../../../../../src/@types/octree/Octree';
import type { StarCatalogCutDrawArgs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCatalogCutDrawArgs';
import type { StarCatalogPickDrawArgs } from '../../../../../src/layers/starCatalog/survey/@types/StarCatalogPickDrawArgs';
import type { StarCutInputs } from '../../../../../src/layers/starCatalog/octreeCut/@types/StarCutInputs';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { EXTINCTION_TARGET_ID } from '../../../../../src/data/rendering/extinctionTarget.constants';
import { dustExtinctionRgb } from '../../../../../src/utils/rendering/dustExtinctionRgb';
import { stretchExtinctionChroma } from '../../../../../src/utils/rendering/stretchExtinctionChroma';
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';

// The star entry's handed value with every catalog fully faded in.
const ALL_ON = { famousStar: 1, gaiaStars: 1, sStar: 1, sun: 1 } as const;

// The draws are the renderer's (`starCatalogRenderer.viewSlot.test.ts`); here they are spies.
const spies = vi.hoisted(() => ({ drawCut: vi.fn(), pickDraw: vi.fn() }));
vi.mock('../../../../../src/layers/starCatalog/survey/render/draw/drawStarCutStream', () => ({
  drawStarCutStream: spies.drawCut,
}));
vi.mock('../../../../../src/layers/starCatalog/survey/render/draw/drawStarCatalogPick', () => ({
  drawStarCatalogPick: spies.pickDraw,
}));

vi.mock('../../../../../src/layers/starCatalog/octreeCut/utils/submitStarCaptureCut', () => ({
  submitStarCaptureCut: vi.fn(),
}));

const RENDERERS = { survey: {}, pick: {} } as never;

const PASS_STUB = {} as unknown as GPURenderPassEncoder;

function camAtPc(distPc: number): Vec3 {
  return [0, 0, distPc * SCALE_UNITS.PC_TO_MPC];
}

function makeCtx(camPos: Readonly<Vec3>): FrameView {
  return {
    snapshot: {
      nowMs: 0,
      focus: ZERO_FOCUS,
      bodyStates: deriveBodyStates(CONST_J2000),
      sceneBodies: [],
    },
    slabs: [makeSlab()],
    drawCamPos: camPos,
    viewKind: 'frame',
    viewSlot: 3,
    canvasSize: { width: 1280, height: 720 },
    drawPxPerRad: 623.5,
  } as unknown as FrameView;
}

function makeFrame(originMpc: Vec3): StarCutInputs {
  return {
    cut: {
      originMpc,
      planes: new Float32Array(24),
      refineThreshold: 0.05,
      worldSpread: 1,
      leafMarginRad: 0.001,
      sources: [
        { source: 'gaiaStars', opacity: 1, drawBudget: 100 },
        { source: 'gaiaStars', opacity: 1, drawBudget: 100 },
      ],
    },
    nowMs: 0,
    sizePx: 6.25,
    brightness: 2,
    glowOverlap: 2.2,
    aggregateIntensityCap: 0.15,
  };
}

function makeRuntime(frame: StarCutInputs | null) {
  const { drawCut, pickDraw } = spies;
  drawCut.mockClear();
  pickDraw.mockClear();
  const catalog = { starCount: 1 } as unknown as Octree<StarColumns>;
  const surveys = new Map([['gaiaStars', { octree: catalog, slotChunks: [], pickSlotChunks: [] }]]);
  const runtime = {
    renderer: {},
    surveys,
    frameCut: { inputs: frame },
    pickCodes: { pickCodeOf: () => 5 },
  } as unknown as StarCatalogRuntime;
  return { runtime, drawCut, pickDraw };
}

const STATE = { settings: { extinction: { rv: 3.1, redness: 1 } } } as unknown as PassState;

// Distinct f64 slab vp and f32 vp, so identity reveals which one is rebased.
function makeNear0View(camPos: Vec3): SlabView {
  return {
    slab: makeSlab(),
    vp: new Float32Array(16),
    camPos,
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

const VIEW_STUB = makeNear0View([0, 0, 0]);

describe('starCatalogPass.enabled', () => {
  it("follows its catalog's handed value", () => {
    const pass = starCatalogPass(makeRuntime(null).runtime);
    const ctx = makeCtx(camAtPc(1_000));
    expect(
      pass.enabled({ state: STATE, ctx, view: VIEW_STUB, fade: ALL_ON, sampledDepth: null }),
    ).toBe(true);
    expect(
      pass.enabled({
        state: STATE,
        ctx,
        view: VIEW_STUB,
        fade: { ...ALL_ON, gaiaStars: 0 },
        sampledDepth: null,
      }),
    ).toBe(false);
  });
});

describe('starCatalogPass.draw', () => {
  it('draws the LEAF stream per source with the SAME cut-origin-rebased vp', () => {
    const camPos = camAtPc(1_000);
    const frame = makeFrame([1, 2, 3]);
    const { runtime, drawCut } = makeRuntime(frame);
    const view = makeNear0View(camPos);

    starCatalogPass(runtime).draw!({
      pass: PASS_STUB,
      view,
      ctx: makeCtx(camPos),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });

    expect(drawCut).toHaveBeenCalledTimes(2);
    const [a, b] = drawCut.mock.calls.map((c) => c[3] as StarCatalogCutDrawArgs);
    expect(a!.stream).toBe('leaf');
    expect(a!.vp).toBe(b!.vp);
    expect(a!.vp).not.toBe(view.vp);
  });

  it('the visual and pick draws both get the context focus, camera-relative to the cut origin', () => {
    const camPos = camAtPc(1_000);
    const { runtime, drawCut, pickDraw } = makeRuntime(makeFrame([1, 2, 3]));
    const focused = {
      ...makeCtx(camPos),
      snapshot: {
        nowMs: 0,
        focus: { center: [4, 6, 8], apparentRadiusMpc: 2, physicalRadiusMpc: 1, blend: 1 },
      },
    } as unknown as FrameView;
    const view = makeNear0View(camPos);
    const pass = starCatalogPass(runtime);

    pass.draw!({
      pass: PASS_STUB,
      view,
      ctx: focused,
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });
    pass.drawPick!({
      pass: PASS_STUB,
      view,
      ctx: focused,
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
    });

    for (const sphere of [
      (drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs).focus,
      (pickDraw.mock.calls[0]![5] as StarCatalogPickDrawArgs).focus,
    ]) {
      expect(sphere.centerRelCamMpc).toEqual([3, 4, 5]);
      expect(sphere.blend).toBe(1);
    }
  });

  it.each([
    ['binds the row and the frame’s kRgb', {} as GPUTextureView],
    ['draws plain, with no extinction,', null],
  ])('the leaf stream %s where the dust row is %#', (_name, row) => {
    const camPos = camAtPc(1_000);
    const { runtime, drawCut } = makeRuntime(makeFrame(camPos));
    starCatalogPass(runtime).draw!({
      pass: PASS_STUB,
      view: makeNear0View(camPos),
      ctx: makeCtx(camPos),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
      sampled: { [EXTINCTION_TARGET_ID]: row },
      sampledDepth: null,
    });
    const { extinction } = drawCut.mock.calls[0]![3] as StarCatalogCutDrawArgs;
    expect(extinction).toEqual(
      row === null ? null : { row, kRgb: stretchExtinctionChroma(dustExtinctionRgb(3.1), 1) },
    );
  });

  it('picks through the plain pipeline: the pick draw carries no extinction', () => {
    const camPos = camAtPc(1_000);
    const { runtime, pickDraw } = makeRuntime(makeFrame(camPos));
    starCatalogPass(runtime).drawPick!({
      pass: PASS_STUB,
      view: makeNear0View(camPos),
      ctx: makeCtx(camPos),
      state: STATE,
      renderers: RENDERERS,
      fade: ALL_ON,
    });
    expect(pickDraw.mock.calls[0]![5]).not.toHaveProperty('extinction');
  });

  it('draws nothing when the frame has no cut', () => {
    const camPos = camAtPc(1_000);
    const { runtime, drawCut } = makeRuntime(null);
    starCatalogPass(runtime).draw!({
      pass: PASS_STUB,
      view: makeNear0View(camPos),
      ctx: makeCtx(camPos),
      state: STATE,
      renderers: {},
      fade: ALL_ON,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawCut).not.toHaveBeenCalled();
  });
});
