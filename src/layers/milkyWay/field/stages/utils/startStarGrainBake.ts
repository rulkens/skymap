import type { FieldRig } from '../@types/FieldRig';
import type { FieldState } from '../@types/FieldState';
import { bakeStarGrain } from '../../volumes/render/jobs/bakeStarGrain';

/**
 * Bakes the star grain for `contrast` unless that is already the exponent last started. A newer
 * contrast aborts the bake it supersedes, so a slow one cannot land after a faster, newer one;
 * `releaseField` aborts it on the off edge. A failed bake keeps its contrast, so a broken compile
 * is reported once and not retried every frame.
 */
export function startStarGrainBake(
  rig: FieldRig,
  state: FieldState,
  contrast: number,
  requestRender: () => void,
): void {
  const { grain } = state;
  if (grain.contrast === contrast) return;
  grain.abort?.abort();
  const abort = new AbortController();
  grain.contrast = contrast;
  grain.running = true;
  grain.abort = abort;
  bakeStarGrain(rig.volumes, contrast, abort.signal)
    .catch((error: unknown) => {
      if (!abort.signal.aborted) console.error('Milky Way star grain bake failed', error);
    })
    .finally(() => {
      if (state.grain.abort !== abort) return;
      grain.running = false;
      requestRender();
    });
}
