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
import type { StarColumns } from '../../../../../src/layers/starCatalog/survey/@types/StarColumns';

// The star entry's handed value with every catalog fully faded in.
const ALL_ON = { famousStar: 1, gaiaStars: 1, sStar: 1, sun: 1 } as const;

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

// The group stands for the (view, R_V) it was resolved for, so a test can name both.
const EXTINCTION = {
  bindGroupFor: (view: SlabView, extinction: unknown) => ({ view, extinction }),
};

function makeRuntime(frame: StarCutInputs | null) {
  const drawCut = vi.fn<(pass: GPURenderPassEncoder, args: StarCatalogCutDrawArgs) => void>();
  const catalog = { starCount: 1 } as unknown as Octree<StarColumns>;
  const renderer = {
    loadedCatalogs: () => [{ source: 'gaiaStars', octree: catalog }][Symbol.iterator](),
    getFrameCut: () => frame,
    snapshotPickSlots: () => {},
    drawCut,
  };
  const pickDraw = vi.fn<(pass: GPURenderPassEncoder, args: StarCatalogPickDrawArgs) => void>();
  const runtime = {
    renderer,
    pickRenderer: { draw: pickDraw },
    extinction: EXTINCTION,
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
    expect(pass.enabled(STATE, ctx, VIEW_STUB, ALL_ON)).toBe(true);
    expect(pass.enabled(STATE, ctx, VIEW_STUB, { ...ALL_ON, gaiaStars: 0 })).toBe(false);
  });
});

describe('starCatalogPass.draw', () => {
  it('draws the LEAF stream per source with the SAME cut-origin-rebased vp', () => {
    const camPos = camAtPc(1_000);
    const frame = makeFrame([1, 2, 3]);
    const { runtime, drawCut } = makeRuntime(frame);
    const view = makeNear0View(camPos);

    starCatalogPass(runtime).draw!(PASS_STUB, view, makeCtx(camPos), STATE, ALL_ON);

    expect(drawCut).toHaveBeenCalledTimes(2);
    const [a, b] = drawCut.mock.calls.map((c) => c[1]);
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

    pass.draw!(PASS_STUB, view, focused, STATE, ALL_ON);
    pass.drawPick!(PASS_STUB, view, focused, STATE, ALL_ON);

    for (const args of [drawCut.mock.calls[0]![1], pickDraw.mock.calls[0]![1]]) {
      expect(args.focus.centerRelCamMpc).toEqual([3, 4, 5]);
      expect(args.focus.blend).toBe(1);
      expect(args.extinction).toEqual({ view, extinction: { rv: 3.1, redness: 1 } });
    }
  });

  it('draws nothing when the frame has no cut', () => {
    const camPos = camAtPc(1_000);
    const { runtime, drawCut } = makeRuntime(null);
    starCatalogPass(runtime).draw!(
      PASS_STUB,
      makeNear0View(camPos),
      makeCtx(camPos),
      STATE,
      ALL_ON,
    );
    expect(drawCut).not.toHaveBeenCalled();
  });
});
