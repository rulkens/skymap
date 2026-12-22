/**
 * sampledDepthOcclusion — the sampled-depth joint of a step: undefined until the body pass
 * has written `foreground:0` this frame, before which its colour is stale and would blank
 * every caption. The selection rings and the occlusion-mask pass bind only this; it never
 * asks for the dome mask, so they need not declare it.
 */

import type { FrameView } from '../../../@types/engine/frame/FrameView';
import type { SlabView } from '../../../@types/engine/frame/SlabView';
import type { SampledDepthSceneOcclusion } from '../../../@types/rendering/SampledDepthSceneOcclusion';
import { sampledDepthBinding } from './sampledDepthBinding';

export function sampledDepthOcclusion(
  ctx: FrameView,
  view: SlabView,
): SampledDepthSceneOcclusion | undefined {
  if (!ctx.snapshot.renderedTargets.has('foreground:0')) return undefined;
  const depth = sampledDepthBinding(view.sampledDepth, ctx.bodyPose, ctx.snapshot.renderTargets);
  return {
    kind: 'sampled-depth',
    colorView: ctx.snapshot.renderTargets.viewOf('foreground:0'),
    depthView: depth.view,
    frame: depth.frame,
  };
}
