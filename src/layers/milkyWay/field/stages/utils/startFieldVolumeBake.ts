import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { bakeFieldNoiseVolumes } from '../../volumes/render/jobs/bakeFieldNoiseVolumes';

/**
 * Starts the noise bake on the field's on edge. A failed bake stays failed until the field goes
 * off and on again, so a broken compile is reported once, not retried every frame; a bake that
 * outlives its field is aborted by `releaseField` and lands nothing.
 */
export function startFieldVolumeBake(
  rig: FieldRig,
  state: FieldState,
  requestRender: () => void,
): void {
  const abort = new AbortController();
  const bake = { running: true, failed: false, abort };
  state.bake = bake;
  bakeFieldNoiseVolumes(rig.volumes, abort.signal)
    .catch((error: unknown) => {
      if (abort.signal.aborted) return;
      bake.failed = true;
      console.error('Milky Way field noise bake failed', error);
    })
    .finally(() => {
      if (state.bake !== bake) return;
      bake.running = false;
      requestRender();
    });
}
