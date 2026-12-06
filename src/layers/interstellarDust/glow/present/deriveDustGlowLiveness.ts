/**
 * deriveDustGlowLiveness — "is there glow to draw this frame?", shared by the march, its upsample
 * and the accumulation planner, so the producer and consumer of `dust-glow` and the mean's restart
 * cannot disagree. It requires the glow switch, a committed pyramid and a settled jitter mask.
 * Pure: the slot's commit binds the pyramid (`createDustVolumeSlot`'s `onCommit`).
 */

import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { VolumeFieldLiveness } from '../../../../@types/rendering/VolumeFieldLiveness';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { deriveVolumeLiveness } from '../../../../utils/volume/deriveVolumeLiveness';
import { interstellarDustRegionPlanner } from '../../volume/plan/interstellarDustRegionPlanner';

export function deriveDustGlowLiveness(
  runtime: InterstellarDustRuntime,
  state: PassState,
  ctx: FrameView,
  fade: number,
): VolumeFieldLiveness<InterstellarDustFieldId> | null {
  const dust = state.settings.interstellarDust;
  // As the extinction march: no unjittered step grid before the mask lands, none lost to a failed one.
  const mask = runtime.jitterMaskSlot.state().kind;
  const maskSettled = mask === 'ready' || mask === 'error';
  if (!dust.showGlow || runtime.volume.committed() === null || !maskSettled) return null;
  const glow = { ...dust.glow, enabled: true };
  // A typed handle only: the result store files a once value by planner name.
  const regions = interstellarDustRegionPlanner(runtime);
  return deriveVolumeLiveness(
    runtime.glow.renderer,
    () => glow,
    () => fade,
    // PRELUDE plans the region before SCENE, so every view reads this frame's value.
    (id) => ctx.snapshot.plans.get(regions).draws[id] ?? null,
  );
}
