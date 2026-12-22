/**
 * overlaySceneOcclusion — the one resolution of what a swap-target overlay binds at
 * group(1), read off the step alone (no rig lookup). A view that wrote the dome mask gets
 * it and never `foreground:0`, which on a rig of several views holds the last view only;
 * any other view gets the sampled-depth joint. The calling pass must declare
 * `'dome-occlusion'` in its `samples`.
 */

import type { OverlaySceneOcclusion } from '../../../@types/rendering/OverlaySceneOcclusion';
import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../@types/engine/frame/SlabView';
import { sampledDepthOcclusion } from './sampledDepthOcclusion';

export function overlaySceneOcclusion(
  ctx: FrameView,
  view: SlabView,
): OverlaySceneOcclusion | undefined {
  const maskView = view.sampledColour('dome-occlusion');
  return maskView === null ? sampledDepthOcclusion(ctx, view) : { kind: 'mask', maskView };
}
