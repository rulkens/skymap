/**
 * createEyeTextureSlot — one of the eye's optional textures behind an `AssetSlot`, which brings its
 * retry policy, race checks and `[loading]` status lines. It loads on the first `texture()` ask (a
 * draw), not on the demand loop's say: whether a sub-layer draws is the renderer's per-frame call.
 * Its arrival calls `requestRender`, since the app's loop sleeps between inputs; a missing file
 * is the slot's error state, with no refetch, and the draws keep the stand-in.
 */

import { createAssetSlot } from '../../../../../packages/shared/src/services/loading/AssetSlot';
import type { EyeTextureSlot } from '../@types/EyeTextureSlot';

const destroyTexture = (texture: GPUTexture): void => texture.destroy();

export function createEyeTextureSlot(
  name: string,
  standIn: GPUTexture,
  load: (signal: AbortSignal) => Promise<GPUTexture>,
  requestRender: () => void,
): EyeTextureSlot {
  const slot = createAssetSlot<GPUTexture, void>({
    name,
    fetch: (_req, signal) => load(signal),
    dispose: destroyTexture,
    onRelease: destroyTexture,
  });
  slot.subscribe((state) => {
    if (state.kind === 'ready') requestRender();
  });
  return {
    texture() {
      if (slot.state().kind === 'idle') void slot.load();
      return slot.current() ?? standIn;
    },
    loading() {
      const { kind } = slot.state();
      return kind === 'loading' || kind === 'committing';
    },
    destroy() {
      slot.release();
      standIn.destroy();
    },
  };
}
