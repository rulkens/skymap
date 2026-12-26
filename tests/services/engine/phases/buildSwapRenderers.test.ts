import { fake } from '../../../helpers/fake';
/**
 * buildSwapRenderers — the re-runnable seam for the
 * `rebuildOnSwapFormat` renderers `GPU_HANDLE_ROWS` flags. Each factory
 * builds a real `GPURenderPipeline` against `device`, which JSDOM's stub
 * `GPUDevice` can't service — mocked so the run completes and the returned
 * set can be checked against the untouched `state.gpu.*`.
 * Importing this file also imports the REST of `GPU_HANDLE_ROWS`'s
 * factories transitively; those stay unmocked safely because only the
 * flagged rows' `construct` ever runs here.
 */

import { describe, it, expect, vi } from 'vitest';
import type { LabelRenderer } from '../../../../src/services/gpu/renderers/labels/@types/LabelRenderer';
import type { Label3DRenderer } from '../../../../src/services/gpu/renderers/labels3d/@types/Label3DRenderer';
import type { EngineState } from '../../../../src/@types/engine/state/EngineState';

function makeStub() {
  return { destroy: vi.fn() };
}

vi.mock('../../../../src/services/gpu/renderers/labels/render/labelRenderer', () => ({
  createLabelRenderer: vi.fn(() => makeStub()),
}));
vi.mock('../../../../src/services/gpu/renderers/devTools/render/debugLineRenderer', () => ({
  createDebugLineRenderer: vi.fn(() => makeStub()),
}));
vi.mock('../../../../src/services/gpu/renderers/letterbox/render/letterboxRenderer', () => ({
  createLetterboxRenderer: vi.fn(() => makeStub()),
}));
vi.mock(
  '../../../../src/services/gpu/renderers/selectionRing/render/selectionRingRenderer',
  () => ({
    createSelectionRingRenderer: vi.fn(() => makeStub()),
  }),
);
vi.mock(
  '../../../../src/services/gpu/renderers/pickDebugOverlay/render/pickDebugOverlayRenderer',
  () => ({
    createPickDebugOverlayRenderer: vi.fn(() => makeStub()),
  }),
);
vi.mock('../../../../src/services/gpu/renderers/compositor/render/compositorRenderer', () => ({
  createCompositorRenderer: vi.fn(() => makeStub()),
}));

// Imported AFTER the mocks so buildSwapRenderers picks up the mocked factories.
import { buildSwapRenderers } from '../../../../src/services/engine/phases/buildSwapRenderers';

/**
 * The six handle keys `buildSwapRenderers` owns on `state.gpu.*`, plus the
 * `uiCtx` input it reads, plus one NOT-flagged row
 * (`label3DRenderer`) — the untouched-identity proof's subject.
 */
function makeState(): EngineState {
  return fake<EngineState>({
    layerTargets: [],
    gpu: {
      // No `format` — `state.gpu.uiCtx` omits it (see EngineGpuHandles);
      // `buildSwapRenderers` composes the live value in itself.
      uiCtx: {
        device: {},
        context: {},
        canvas: {},
      },
      labelRendererCosmo: null,
      debugLineRenderer: null,
      letterboxRenderer: null,
      selectionRingRenderer: null,
      pickDebugOverlay: null,
      compositorTonemap: null,
      compositorFilm: null,
      labelRendererNear: null,
      label3DRenderer: fake<Label3DRenderer>({}),
    },
  });
}

describe('buildSwapRenderers', () => {
  // applySwapFormat's tests mock this module, so only here does a build that
  // tears down or overwrites the live set (the old frame-loop window) fail.
  it('builds a fresh set without destroying or replacing the live renderers', async () => {
    const state = makeState();
    const destroy = vi.fn();
    const live = fake<LabelRenderer>({ resources: { uniforms: fake<GPUBuffer>({ destroy }) } });
    state.gpu.labelRendererCosmo = live;

    const built = await buildSwapRenderers(state, 'rgba16float');

    expect(destroy).not.toHaveBeenCalled();
    expect(state.gpu.labelRendererCosmo).toBe(live);
    expect(built.get('labelRendererCosmo')).toBeDefined();
    expect(built.get('labelRendererCosmo')).not.toBe(live);
    expect(built.has('label3DRenderer')).toBe(false);
  });
});
