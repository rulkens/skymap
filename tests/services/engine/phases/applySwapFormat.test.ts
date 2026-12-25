import { fake } from '../../../helpers/fake';
/**
 * applySwapFormat tests — the pre-bootstrap guard, the repeated-dispatch no-op,
 * build-before-swap (the old set must keep drawing until the new one exists),
 * the stale-build drop, the render-request that wakes the passive scheduler,
 * and the toneMapping argument shape. `buildSwapRenderers` is mocked so each
 * test controls when the build resolves.
 */

import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { RenderTargetSpec } from '../../../../src/@types/engine/frame/RenderTargetSpec';
import type { LabelRenderer } from '../../../../src/services/gpu/renderers/labels/@types/LabelRenderer';
import type { SwapRendererSet } from '../../../../src/@types/engine/handles/SwapRendererSet';

vi.mock('../../../../src/services/engine/phases/buildSwapRenderers', () => ({
  buildSwapRenderers: vi.fn(),
}));

// Imported after the mock so applySwapFormat picks up the stub.
import { applySwapFormat } from '../../../../src/services/engine/phases/applySwapFormat';
import { buildSwapRenderers } from '../../../../src/services/engine/phases/buildSwapRenderers';

// Lets the build promise's `.then` and `.catch` run.
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function deferredBuild() {
  let resolve!: (set: SwapRendererSet) => void;
  vi.mocked(buildSwapRenderers).mockReturnValueOnce(new Promise((r) => (resolve = r)));
  return (set: SwapRendererSet) => resolve(set);
}

// The store's desired format moves first; the engine then asks for the rebuild.
function request(state: EngineState, format: GPUTextureFormat) {
  (state as { desiredSwapFormat: GPUTextureFormat }).desiredSwapFormat = format;
  return applySwapFormat(state, format);
}

// A renderer is data: disposing one destroys the GPU buffers reachable from its resources.
const destroys = new WeakMap<LabelRenderer, Mock>();
const makeRenderer = () => {
  const destroy = vi.fn();
  const renderer = fake<LabelRenderer>({ resources: { uniforms: fake<GPUBuffer>({ destroy }) } });
  destroys.set(renderer, destroy);
  return renderer;
};
const destroyOf = (renderer: LabelRenderer) => destroys.get(renderer);

function makeState(liveFormat: GPUTextureFormat) {
  const specs: RenderTargetSpec[] = [
    {
      id: 'swap',
      format: liveFormat,
      depth: null,
      scale: 1,
      clearValue: { r: 0, g: 0, b: 0, a: 1 },
    },
  ];
  const device = {};
  const configure = vi.fn();
  const setSwapFormat = vi.fn();
  const requestRender = vi.fn();
  const oldRenderer = makeRenderer();
  const state = fake<EngineState>({
    desiredSwapFormat: liveFormat,
    gpu: {
      renderTargets: { specs, specOf: () => specs[0]!, setSwapFormat },
      uiCtx: { device, context: { configure }, canvas: {} },
      labelRendererCosmo: oldRenderer,
    },
    subsystems: { scheduler: { requestRender } },
  });
  return { state, device, configure, setSwapFormat, requestRender, oldRenderer };
}

describe('applySwapFormat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buildSwapRenderers).mockResolvedValue(new Map());
  });

  it('does not throw when dispatched before renderTargets/uiCtx exist (boot ordering)', () => {
    // initGpu dispatches engineHdrCapabilityChanged before it constructs either handle.
    const state = fake<EngineState>({ gpu: { renderTargets: null, uiCtx: null } });

    expect(() => applySwapFormat(state, 'bgra8unorm')).not.toThrow();
  });

  it('is a no-op when the desired format already matches the live format', async () => {
    const { state, configure } = makeState('bgra8unorm');

    applySwapFormat(state, 'bgra8unorm');
    await flush();

    expect(buildSwapRenderers).not.toHaveBeenCalled();
    expect(configure).not.toHaveBeenCalled();
  });

  it('applySwapFormat keeps the old renderers until the new set is built', async () => {
    const { state, configure, setSwapFormat, oldRenderer } = makeState('bgra8unorm');
    const resolveBuild = deferredBuild();

    request(state, 'rgba16float');
    await flush();

    expect(destroyOf(oldRenderer)).not.toHaveBeenCalled();
    expect(configure).not.toHaveBeenCalled();
    expect(setSwapFormat).not.toHaveBeenCalled();

    const fresh = makeRenderer();
    resolveBuild(new Map([['labelRendererCosmo', fresh]]));
    await flush();

    expect(destroyOf(oldRenderer)).toHaveBeenCalledTimes(1);
    expect(state.gpu.labelRendererCosmo).toBe(fresh);
    expect(setSwapFormat).toHaveBeenCalledWith('rgba16float');
  });

  it('applySwapFormat drops a build the store no longer wants', async () => {
    const { state, configure, setSwapFormat } = makeState('bgra8unorm');
    const resolveFirst = deferredBuild();
    const resolveSecond = deferredBuild();

    request(state, 'rgba16float');
    request(state, 'rgba8unorm');
    const second = makeRenderer();
    resolveSecond(new Map([['labelRendererCosmo', second]]));
    await flush();
    const first = makeRenderer();
    resolveFirst(new Map([['labelRendererCosmo', first]]));
    await flush();

    expect(state.gpu.labelRendererCosmo).toBe(second);
    expect(destroyOf(first)).toHaveBeenCalledTimes(1);
    expect(destroyOf(second)).not.toHaveBeenCalled();
    expect(configure).toHaveBeenCalledTimes(1);
    expect(setSwapFormat).toHaveBeenCalledWith('rgba8unorm');
  });

  it('a toggle back to the live format during a build leaves the old set live', async () => {
    const { state, configure, oldRenderer } = makeState('bgra8unorm');
    const mutable = state as { desiredSwapFormat: GPUTextureFormat };
    const resolveBuild = deferredBuild();

    request(state, 'rgba16float');
    mutable.desiredSwapFormat = 'bgra8unorm';
    const fresh = makeRenderer();
    resolveBuild(new Map([['labelRendererCosmo', fresh]]));
    await flush();

    expect(destroyOf(fresh)).toHaveBeenCalledTimes(1);
    expect(destroyOf(oldRenderer)).not.toHaveBeenCalled();
    expect(configure).not.toHaveBeenCalled();
  });

  // context.configure() swaps the drawing buffer, and neither trigger
  // (setHdrEnabled, engineHdrCapabilityChanged) is a WAKE_ROUTE (see
  // watchWakeSaga): missing this leaves a paused canvas blank.
  it('requests a render when the format actually changes', async () => {
    const { state, requestRender } = makeState('bgra8unorm');

    request(state, 'rgba16float');
    await flush();

    expect(requestRender).toHaveBeenCalledTimes(1);
  });

  // The toneMapping spread IS the feature: it makes the swap chain display
  // extended range instead of clamping at paper white.
  it('going to rgba16float requests extended tone mapping alongside the right device/format/alphaMode', async () => {
    const { state, device, configure } = makeState('bgra8unorm');

    request(state, 'rgba16float');
    await flush();

    expect(configure).toHaveBeenCalledWith({
      device,
      format: 'rgba16float',
      alphaMode: 'premultiplied',
      toneMapping: { mode: 'extended' },
    });
  });

  it('going to the preferred SDR format requests no toneMapping key at all', async () => {
    const { state, device, configure } = makeState('rgba16float');

    request(state, 'bgra8unorm');
    await flush();

    // Object.keys, not toEqual alone: toEqual treats an explicit
    // `toneMapping: undefined` as an absent key, which the browser does not.
    const call = configure.mock.calls[0]![0] as Record<string, unknown>;
    expect(call).toEqual({ device, format: 'bgra8unorm', alphaMode: 'premultiplied' });
    expect(Object.keys(call)).not.toContain('toneMapping');
  });
});
