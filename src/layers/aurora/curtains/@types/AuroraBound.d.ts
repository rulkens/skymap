import type { AuroraBand } from '../../band/@types/AuroraBand';

/** What one aurora draw binds that its renderer does not own. */
export type AuroraBound = {
  /** `SampledDepthBinding.view`: the scene's depth, or the far placeholder. */
  readonly sceneDepth: GPUTextureView;
  /** The engine's blue-noise mask (`state.gpu.jitterMask`). */
  readonly jitterMask: GPUTexture;
  readonly band: AuroraBand;
};
