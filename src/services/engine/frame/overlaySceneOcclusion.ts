/**
 * overlaySceneOcclusion — the one resolution of what a swap-target overlay binds at
 * group(1), read off the step alone (no rig lookup). A view that wrote the dome mask gets
 * it and never `foreground:0`, which on a rig of several views holds the last view only;
 * any other view gets the sampled-depth joint.
 */

import type { OverlaySceneOcclusion } from '../../../@types/rendering/OverlaySceneOcclusion';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { SampledDepth } from '../../../@types/engine/frame/SampledDepth';
import { sampledDepthOcclusion } from './sampledDepthOcclusion';

export function overlaySceneOcclusion(
  ctx: FrameView,
  maskView: GPUTextureView | null,
  sampledDepth: SampledDepth | null,
): OverlaySceneOcclusion | undefined {
  return maskView === null ? sampledDepthOcclusion(ctx, sampledDepth) : { kind: 'mask', maskView };
}
