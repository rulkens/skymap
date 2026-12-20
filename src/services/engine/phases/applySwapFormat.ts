/**
 * applySwapFormat — builds the swap-format renderer set for `desired` while the
 * old set keeps drawing, then in one synchronous step reconfigures the context,
 * repoints the `swap` row and swaps the rows. A build that a newer request (or
 * `destroy()`) overtook is dropped. Builds nothing when `desired` is live or
 * already pending, nor before `renderTargets`/`uiCtx`/`fontAtlases` all exist:
 * initGpu builds them at different points, so a boot-time or leaked-listener
 * call can land in between, and `buildSwapRenderers` dereferences `fontAtlases`.
 */

import { buildSwapRenderers } from './buildSwapRenderers';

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
  // Back to the live format: no rebuild, and clearing the claim drops any in-flight build.
  if (renderTargets.specOf('swap').format === desired) {
    state.pendingSwapFormat = null;
    return;
  }
  if (state.pendingSwapFormat === desired) return;
  state.pendingSwapFormat = desired;

  let built: SwapRendererSet;
  try {
    built = await buildSwapRenderers(state, desired);
  } catch (err: unknown) {
    // Clear the claim, or a retry for the same format would no-op forever. Never
    // rethrown: ReconcileEffects calls this fire-and-forget.
    if (state.pendingSwapFormat === desired) state.pendingSwapFormat = null;
    console.error(`applySwapFormat: rebuild for ${desired} failed`, err);
    return;
  }

  // destroy() nulls uiCtx: the context and rows this build would replace are gone.
  if (state.pendingSwapFormat !== desired || state.gpu.uiCtx === null) {
    for (const handle of built.values()) handle.destroy();
    return;
  }
  state.pendingSwapFormat = null;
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
    gpu[key]?.destroy();
    gpu[key] = handle;
  }
  // context.configure() replaces the drawing buffer; neither trigger
  // (setHdrEnabled, engineHdrCapabilityChanged) is a wake route, so without
  // this the canvas stays blank until the next interaction wakes the loop.
  state.subsystems.scheduler.requestRender();
}
