/**
 * flowCompute — the row's own gate (handed value above 0 AND the cube committed) and what
 * it hands the renderer: the frame's single encoder, never an out-of-band submit.
 */
import { describe, it, expect, vi } from 'vitest';
import { flowCompute } from '../../../../../src/layers/flow/streamlines/computes/flowCompute';
import type { FlowRuntime } from '../../../../../src/layers/flow/@types/FlowRuntime';
import type { FlowFieldRenderer } from '../../../../../src/layers/flow/streamlines/@types/FlowFieldRenderer';
import type { FlowSettings } from '../../../../../src/layers/flow/@types/FlowSettings';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';

/** A spy flow renderer — only `encodeCompute` is exercised by these tests. */
function spyRenderer(): FlowFieldRenderer & { encodeCompute: ReturnType<typeof vi.fn> } {
  return {
    label: 'flowFieldRenderer',
    upload: vi.fn(),
    reconcile: vi.fn(),
    encodeCompute: vi.fn(),
    draw: vi.fn(),
    destroy: vi.fn(),
  } as unknown as FlowFieldRenderer & { encodeCompute: ReturnType<typeof vi.fn> };
}

function flowStub(over: Partial<FlowSettings> = {}): FlowSettings {
  return {
    enabled: true,
    mode: 'advect',
    intensity: 0.7,
    count: 40000,
    trail: 0.003,
    flowSpeed: 0.06,
    densityBias: 1,
    wander: 0.15,
    boundaryFadeWidth: 0.1,
    ...over,
  };
}

/** A ready asset slot — `slotReady` reads `committed() !== null`. */
function readySlot() {
  return { committed: () => ({ kind: 'ready', req: undefined, value: undefined, loadedAtMs: 0 }) };
}

/** The runtime `flowCompute(runtime)` closes over: the renderer and the load status. */
function makeRuntime(init: { renderer: FlowFieldRenderer; slot?: unknown }): FlowRuntime {
  return {
    renderer: init.renderer,
    // `'slot' in init` (not `??`) so a caller can pass `slot: null` to model
    // the pre-wireSlots window — `null ?? readySlot()` would swallow it.
    slot: 'slot' in init ? init.slot : readySlot(),
  } as unknown as FlowRuntime;
}

/** The minimal `PassState` `encode` reads: `settings.flow`, forwarded to the renderer. */
function stateStub(flow?: Partial<FlowSettings>): PassState {
  return { settings: { flow: flowStub(flow) } } as unknown as PassState;
}

const encoder = {} as unknown as GPUCommandEncoder;

const NOW_MS = 12345;
const ctxStub = { snapshot: { nowMs: NOW_MS } } as unknown as FrameView;

describe('flowCompute', () => {
  // Off but still fading: the switch must not stop the integrator, or the ribbons freeze
  // mid fade-out while the pass still draws them.
  it('integrates while switched off but still fading', () => {
    const renderer = spyRenderer();
    const runtime = makeRuntime({ renderer });
    flowCompute(runtime).encode(
      encoder,
      ctxStub,
      stateStub({ enabled: false }),
      () => ({}),
      {},
      0.4,
    );
    expect(renderer.encodeCompute).toHaveBeenCalledTimes(1);
  });

  it('skips at a handed value of 0, even with the switch on', () => {
    const renderer = spyRenderer();
    const runtime = makeRuntime({ renderer });
    flowCompute(runtime).encode(encoder, ctxStub, stateStub({ enabled: true }), () => ({}), {}, 0);
    expect(renderer.encodeCompute).not.toHaveBeenCalled();
  });

  it('skips when the cube is not loaded', () => {
    const renderer = spyRenderer();
    const runtime = makeRuntime({ renderer, slot: null });
    flowCompute(runtime).encode(encoder, ctxStub, stateStub(), () => ({}), {}, 1);
    expect(renderer.encodeCompute).not.toHaveBeenCalled();
  });

  it('delegates to encodeCompute when visible + loaded, forwarding nowMs and the timing slot', () => {
    const renderer = spyRenderer();
    const runtime = makeRuntime({ renderer });
    const state = stateStub({ enabled: true });
    // The step's own GPU-timing slot rides through to the renderer — without it
    // the prelude's dispatch is untimed and its cost drains into whichever
    // render pass opens next, reading there as that pass regressing.
    const claim = () => ({});
    flowCompute(runtime).encode(encoder, ctxStub, state, claim, {}, 1);
    expect(renderer.encodeCompute).toHaveBeenCalledTimes(1);
    expect(renderer.encodeCompute).toHaveBeenCalledWith(
      encoder,
      (state as unknown as { settings: { flow: FlowSettings } }).settings.flow,
      NOW_MS,
      claim,
    );
  });
});
