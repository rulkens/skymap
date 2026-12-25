import { fake } from '../../../../helpers/fake';
/**
 * flowFieldPass tests — the enabled() gate (the runtime slot's committed state) and
 * the draw delegation to the runtime's own renderer at the handed value. No real
 * GPUDevice — every GPU-typed value is a cast stub.
 */
import { describe, it, expect, vi } from 'vitest';
import { drawFlowRibbons } from '../../../../../src/layers/flow/streamlines/render/draw/drawFlowRibbons';
import { flowFieldPass } from '../../../../../src/layers/flow/streamlines/passes/flowFieldPass';
import { makeCosmoSlab } from '../../../../fixtures/makeCosmoSlab';
import type { EngineState } from '../../../../../src/@types/engine/state/EngineState';
import type { FlowRuntime } from '../../../../../src/layers/flow/@types/FlowRuntime';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';
import type { SlabView } from '../../../../../src/@types/engine/frame/SlabView';
import type { Mat4 } from 'wgpu-matrix';

function makeCtx(): FrameView {
  return fake<FrameView>({
    snapshot: {
      isReady: true,
      nowMs: 0,
      simDays: 0,
      focusBlend: 0,
      focus: {
        center: [0, 0, 0] as Readonly<[number, number, number]>,
        apparentRadiusMpc: 1,
        physicalRadiusMpc: 0,
        blend: 0,
      },
      renderTargets: {} as never,
      renderedTargets: new Set<string>(),
    },
    viewSlot: 0,
    viewKind: 'frame',
    bodyPose: () => null,
    cam: {} as never,
    vp: new Float32Array(16) as unknown as Mat4,
    slabs: [],
    canvasSize: { width: 1280, height: 720 },
    drawCamPos: [0, 0, 5] as Readonly<[number, number, number]>,
    drawPxPerRad: 720,
  });
}

function makeView(): SlabView {
  return {
    slab: makeCosmoSlab(),
    vp: new Float32Array(16),
    camPos: [0, 0, 5],
    viewportPx: [1280, 720],
    window: { originPx: [0, 0], sizePx: [1280, 720] },
  };
}

function makeState(): EngineState {
  return fake<EngineState>({ settings: { flow: { enabled: true } } });
}

vi.mock('../../../../../src/layers/flow/streamlines/render/draw/drawFlowRibbons', () => ({
  drawFlowRibbons: vi.fn(),
}));

function makeRuntime(over: { loaded?: boolean } = {}): FlowRuntime {
  const ready = over.loaded ?? true;
  return {
    slot: {
      committed: () =>
        ready ? { kind: 'ready', req: undefined, value: undefined, loadedAtMs: 0 } : null,
    },
    renderer: {},
    sim: {},
  } as unknown as FlowRuntime;
}

const PASS_STUB = {
  setPipeline: vi.fn(),
  setBindGroup: vi.fn(),
  draw: vi.fn(),
} as unknown as GPURenderPassEncoder;

describe('flowFieldPass.enabled', () => {
  it('returns false when the cube is not loaded, even at full value', () => {
    const pass = flowFieldPass(makeRuntime({ loaded: false }));
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(),
        view: makeView(),
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(false);
  });

  it('returns true once the cube is loaded', () => {
    const pass = flowFieldPass(makeRuntime({ loaded: true }));
    expect(
      pass.enabled({
        state: makeState(),
        ctx: makeCtx(),
        view: makeView(),
        fade: 1,
        sampledDepth: null,
      }),
    ).toBe(true);
  });
});

describe('flowFieldPass.draw', () => {
  it('draws the ribbons with the runtime renderer and sim, vp, viewport, settings.flow, and handed value', () => {
    const runtime = makeRuntime();
    const pass = flowFieldPass(runtime);
    const state = makeState();
    const view = makeView();
    const renderer = {};
    pass.draw({
      pass: PASS_STUB,
      view,
      ctx: makeCtx(),
      state,
      renderers: { flow: renderer } as never,
      fade: 0.42,
      sampled: {},
      sampledDepth: null,
    });
    expect(drawFlowRibbons).toHaveBeenCalledWith(
      PASS_STUB,
      renderer,
      runtime.sim,
      view.vp,
      view.viewportPx,
      state.settings.flow,
      0.42,
    );
  });
});
