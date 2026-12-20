/**
 * applySwapFormat tests — the pre-bootstrap guard, the repeated-dispatch no-op,
 * build-before-swap (the old set must keep drawing until the new one exists),
 * the stale-build drop, the render-request that wakes the passive scheduler,
 * and the toneMapping argument shape. `buildSwapRenderers` is mocked so each
 * test controls when the build resolves.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';
import type { RenderTargetSpec } from '../../../../src/@types/engine/frame/RenderTargetSpec';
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

const makeRenderer = () => ({ destroy: vi.fn() });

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
  const state = {
    pendingSwapFormat: null,
    gpu: {
      renderTargets: { specs, specOf: () => specs[0]!, setSwapFormat },
      uiCtx: { device, context: { configure }, canvas: {} },
      fontAtlases: {},
      labelRendererCosmo: oldRenderer,
    },
    subsystems: { scheduler: { requestRender } },
  } as unknown as EngineState;
  return { state, device, configure, setSwapFormat, requestRender, oldRenderer };
}

describe('applySwapFormat', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(buildSwapRenderers).mockResolvedValue(new Map());
  });

  it('does not throw when dispatched before renderTargets/uiCtx exist (boot ordering)', () => {
    // initGpu dispatches engineHdrCapabilityChanged before it constructs either handle.
    const state = { gpu: { renderTargets: null, uiCtx: null } } as unknown as EngineState;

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

    applySwapFormat(state, 'rgba16float');
    await flush();

    expect(oldRenderer.destroy).not.toHaveBeenCalled();
    expect(configure).not.toHaveBeenCalled();
    expect(setSwapFormat).not.toHaveBeenCalled();

    const fresh = makeRenderer();
    resolveBuild(new Map([['labelRendererCosmo', fresh]]));
    await flush();

    expect(oldRenderer.destroy).toHaveBeenCalledTimes(1);
    expect(state.gpu.labelRendererCosmo).toBe(fresh);
    expect(setSwapFormat).toHaveBeenCalledWith('rgba16float');
  });

  it('applySwapFormat drops a build overtaken by a newer format', async () => {
    const { state, configure, setSwapFormat } = makeState('bgra8unorm');
    const resolveFirst = deferredBuild();
    const resolveSecond = deferredBuild();

    applySwapFormat(state, 'rgba16float');
    applySwapFormat(state, 'rgba8unorm');
    const second = makeRenderer();
    resolveSecond(new Map([['labelRendererCosmo', second]]));
    await flush();
    const first = makeRenderer();
    resolveFirst(new Map([['labelRendererCosmo', first]]));
    await flush();

    expect(state.gpu.labelRendererCosmo).toBe(second);
    expect(first.destroy).toHaveBeenCalledTimes(1);
    expect(second.destroy).not.toHaveBeenCalled();
    expect(configure).toHaveBeenCalledTimes(1);
    expect(setSwapFormat).toHaveBeenCalledTimes(1);
    expect(setSwapFormat).toHaveBeenCalledWith('rgba8unorm');
  });

  it('retries a format whose build rejected', async () => {
    const { state } = makeState('bgra8unorm');
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.mocked(buildSwapRenderers).mockRejectedValueOnce(new Error('pipeline failed'));

    applySwapFormat(state, 'rgba16float');
    await flush();
    applySwapFormat(state, 'rgba16float');

    expect(buildSwapRenderers).toHaveBeenCalledTimes(2);
    consoleError.mockRestore();
  });

  // context.configure() swaps the drawing buffer, and neither trigger
  // (setHdrEnabled, engineHdrCapabilityChanged) is a WAKE_ROUTE (see
  // watchWakeSaga): missing this leaves a paused canvas blank.
  it('requests a render when the format actually changes', async () => {
    const { state, requestRender } = makeState('bgra8unorm');

    applySwapFormat(state, 'rgba16float');
    await flush();

    expect(requestRender).toHaveBeenCalledTimes(1);
  });

  // The toneMapping spread IS the feature: it makes the swap chain display
  // extended range instead of clamping at paper white.
  it('going to rgba16float requests extended tone mapping alongside the right device/format/alphaMode', async () => {
    const { state, device, configure } = makeState('bgra8unorm');

    applySwapFormat(state, 'rgba16float');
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

    applySwapFormat(state, 'bgra8unorm');
    await flush();

    // Object.keys, not toEqual alone: toEqual treats an explicit
    // `toneMapping: undefined` as an absent key, which the browser does not.
    const call = configure.mock.calls[0]![0] as Record<string, unknown>;
    expect(call).toEqual({ device, format: 'bgra8unorm', alphaMode: 'premultiplied' });
    expect(Object.keys(call)).not.toContain('toneMapping');
  });
});
