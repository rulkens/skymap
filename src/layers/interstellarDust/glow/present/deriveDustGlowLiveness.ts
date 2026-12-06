/**
 * deriveDustGlowLiveness — "is there glow to draw this frame?", shared by the march and its upsample
 * so the producer and consumer of `dust-glow` cannot disagree. It requires what the row's
 * `allocateWhen` requires (the switch and a committed pyramid), so it never reads a released row;
 * and binds the committed pyramid first, so a tier switch's new texture is drawn the frame it lands.
 */

import type { FrameView } from '../../../../@types/engine/frame/FrameView';
import type { PassState } from '../../../../@types/engine/frame/PassState';
import type { VolumeFieldLiveness } from '../../../../@types/rendering/VolumeFieldLiveness';
import type { InterstellarDustFieldId } from '../../@types/InterstellarDustFieldId';
import type { InterstellarDustRuntime } from '../../@types/InterstellarDustRuntime';
import { interstellarDustRegionPlanner } from '../../volume/plan/interstellarDustRegionPlanner';

export function deriveDustGlowLiveness(
  runtime: InterstellarDustRuntime,
  state: PassState,
  ctx: FrameView,
  fade: number,
): VolumeFieldLiveness<InterstellarDustFieldId> | null {
  const dust = state.settings.interstellarDust;
  const committed = runtime.volume.committed();
  // As the extinction march: no unjittered step grid before the mask lands, none lost to a failed one.
  const mask = runtime.jitterMaskSlot.state().kind;
  if (!dust.showGlow || committed === null || (mask !== 'ready' && mask !== 'error')) return null;
  runtime.glow.bind(committed.value);
  const settings = { ...dust.glow, enabled: true };
  const settingsOf = () => settings;
  const fadeOpacityOf = () => fade;
  if (!runtime.glow.renderer.hasActiveFields(settingsOf, fadeOpacityOf)) return null;
  // A typed handle only: the result store files a once value by planner name.
  const regions = interstellarDustRegionPlanner(runtime);
  return {
    settingsOf,
    fadeOpacityOf,
    // PRELUDE plans the region before SCENE, so every view reads this frame's value.
    regionOf: (id) => ctx.snapshot.plans.get(regions).draws[id] ?? null,
  };
}
