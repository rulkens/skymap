import { fake } from '../../../../helpers/fake';
/**
 * flowCompute — the row's own gate (handed value above 0 AND the cube committed) and what
 * it hands the renderer: the frame's single encoder, never an out-of-band submit.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { encodeFlow } from '../../../../../src/layers/flow/streamlines/render/encode/encodeFlow';
import { flowCompute } from '../../../../../src/layers/flow/streamlines/computes/flowCompute';
import type { FlowRuntime } from '../../../../../src/layers/flow/@types/FlowRuntime';
import type { FlowFieldRenderer } from '../../../../../src/layers/flow/streamlines/@types/FlowFieldRenderer';
import type { FlowSettings } from '../../../../../src/layers/flow/@types/FlowSettings';
import type { PassState } from '../../../../../src/@types/engine/frame/PassState';
import type { FrameView } from '../../../../../src/@types/engine/frame/FrameView';

vi.mock('../../../../../src/layers/flow/streamlines/render/encode/encodeFlow', () => ({
  encodeFlow: vi.fn(),
}));

const RENDERER = fake<FlowFieldRenderer>({ label: 'flow' });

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
function makeRuntime(init: { slot?: unknown } = {}): FlowRuntime {
  return {
    renderer: RENDERER,
    sim: {},
    // `'slot' in init` (not `??`) so a caller can pass `slot: null` to model
    // the pre-wireSlots window — `null ?? readySlot()` would swallow it.
    slot: 'slot' in init ? init.slot : readySlot(),
  } as unknown as FlowRuntime;
}

/** The minimal `PassState` `encode` reads: `settings.flow`, forwarded to the renderer. */
function stateStub(flow?: Partial<FlowSettings>): PassState {
  return fake<PassState>({ settings: { flow: flowStub(flow) } });
}

const encoder = {} as unknown as GPUCommandEncoder;

const NOW_MS = 12345;
const ctxStub = fake<FrameView>({ snapshot: { nowMs: NOW_MS } });

/** Runs the row the way the executor does: the renderers it declares, then `encode` with them. */
function run(runtime: FlowRuntime, state: PassState, fade: number, claim = () => ({})) {
  const row = flowCompute(runtime);
  const renderers = row.encodeRenderers(state);
  row.encode(encoder, ctxStub, state, claim, renderers as never, fade);
  return renderers;
}

describe('flowCompute', () => {
  beforeEach(() => vi.mocked(encodeFlow).mockClear());

  // Off but still fading: the switch must not stop the integrator, or the ribbons freeze
  // mid fade-out while the pass still draws them.
  it('integrates while switched off but still fading', () => {
    run(makeRuntime(), stateStub({ enabled: false }), 0.4);
    expect(encodeFlow).toHaveBeenCalledTimes(1);
  });

  it('skips at a handed value of 0, even with the switch on', () => {
    run(makeRuntime(), stateStub({ enabled: true }), 0);
    expect(encodeFlow).not.toHaveBeenCalled();
  });

  it('declares no renderer, and skips, when the cube is not loaded', () => {
    const renderers = run(makeRuntime({ slot: null }), stateStub(), 1);
    expect(renderers).toEqual({ flow: null });
    expect(encodeFlow).not.toHaveBeenCalled();
  });

  it('dispatches when visible + loaded, forwarding the sim, nowMs and the timing slot', () => {
    const runtime = makeRuntime();
    const state = stateStub({ enabled: true });
    // The step's own GPU-timing slot rides through to the dispatch — without it
    // the prelude's dispatch is untimed and its cost drains into whichever
    // render pass opens next, reading there as that pass regressing.
    const claim = () => ({});
    run(runtime, state, 1, claim);
    expect(encodeFlow).toHaveBeenCalledWith(
      encoder,
      RENDERER,
      runtime.sim,
      (state as unknown as { settings: { flow: FlowSettings } }).settings.flow,
      NOW_MS,
      claim,
    );
  });
});
