/**
 * applySwapFormat — builds the swap-format renderer set for `desired` while the
 * old set keeps drawing, then in one synchronous step reconfigures the context,
 * repoints the `swap` row and swaps the rows. The store's desired format
 * (`state.desiredSwapFormat`) decides staleness: a build it no longer wants, or
 * one finishing after `destroy()`, is dropped. Builds nothing when `desired` is
 * live, nor before `renderTargets`/`uiCtx`/`fontAtlases` all exist (initGpu
 * builds them at different points). A repeated dispatch of one format during a
 * build starts a second build whose swap replaces the first: redundant, correct.
 */

import { buildSwapRenderers } from './buildSwapRenderers';
import { disposeHandle } from '../gpuHandles/disposeHandle';

import type { EngineState } from '../../../@types/engine/state/EngineState';
import type { GpuHandleKey } from '../../../@types/engine/handles/GpuHandleKey';
import type { Disposable } from '../../../@types/engine/handles/Disposable';
import type { SwapRendererSet } from '../../../@types/engine/handles/SwapRendererSet';

export async function applySwapFormat(
  state: EngineState,
  desired: GPUTextureFormat,
): Promise<void> {
  if (state.gpu.renderTargets === null || state.gpu.uiCtx === null) return;
  if (state.gpu.fontAtlases === null) return;

  const renderTargets = state.gpu.renderTargets;
  if (renderTargets.specOf('swap').format === desired) return;

  let built: SwapRendererSet;
  try {
    built = await buildSwapRenderers(state, desired);
  } catch (err: unknown) {
    // Never rethrown: ReconcileEffects calls this fire-and-forget.
    console.error(`applySwapFormat: rebuild for ${desired} failed`, err);
    return;
  }

  // destroy() nulls uiCtx: the context and rows this build would replace are gone.
  if (state.desiredSwapFormat !== desired || state.gpu.uiCtx === null) {
    for (const handle of built.values()) disposeHandle(handle);
    return;
  }
  const { device, context } = state.gpu.uiCtx;
  context.configure({
    device,
    format: desired,
    alphaMode: 'premultiplied',
    ...(desired === 'rgba16float' ? { toneMapping: { mode: 'extended' } } : {}),
  });
  renderTargets.setSwapFormat(desired);
  const gpu = state.gpu as Record<GpuHandleKey, Disposable | null>;
  for (const [key, handle] of built) {
    const old = gpu[key];
    if (old) disposeHandle(old);
    gpu[key] = handle;
  }
  // context.configure() replaces the drawing buffer; neither trigger
  // (setHdrEnabled, engineHdrCapabilityChanged) is a wake route, so without
  // this the canvas stays blank until the next interaction wakes the loop.
  state.subsystems.scheduler.requestRender();
}
