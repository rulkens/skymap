import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import { SCENE_EARTH } from '../../../../data/bodies/sceneEarth';
import { sceneBodyStates } from '../../../../services/engine/frame/sceneBodyStates';
import type { AuroraRuntime } from '../../@types/AuroraRuntime';

/**
 * Whether the march draws this frame, shared with its upsample: with the march off the `aurora`
 * target is not cleared, so an upsample on its own would add what the target last held.
 */
export function deriveAuroraLiveness(
  runtime: AuroraRuntime,
  state: PassState,
  ctx: FrameView,
): boolean {
  // Without the baked band there is nothing to march. Before the mask lands a march shows the
  // zero mask's step grid; a mask the loader gave up on draws unjittered rather than keeping the
  // aurora off for the session.
  const mask = runtime.jitterMaskSlot.state().kind;
  return (
    (mask === 'ready' || mask === 'error') &&
    runtime.band.current !== null &&
    sceneBodyStates(state, ctx).has(SCENE_EARTH.id)
  );
}
