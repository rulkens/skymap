import type { Tier } from '../../../../../packages/shared/src/@types/data/Tier';
import type { VolumeFieldSettings } from '../../../../@types/settings/VolumeFieldSettings';
import type { DetailRegionDraw } from '../../../../@types/rendering/DetailRegionDraw';

/**
 * every input outside the view that the density running mean depends on,
 * as one exact string: a change restarts the mean. Numbers are never rounded, so a fade in flight
 * restarts every frame. A `VolumeFieldSettings` member left out here would freeze the converged
 * image on that slider at rest (its test moves each key of a settings literal TS forces complete).
 * `pipelinesReady` restarts the mean when the march (and the LEVELS twins) land: the frames before
 * drew nothing, and without the restart they would count toward the sample cap, so the view stays blank
 * or the first drawn frame blends at weight 1/n over a target nothing wrote.
 */
export function densityAccumulationKey<Id extends string>(
  ids: readonly Id[],
  settingsOf: (id: Id) => VolumeFieldSettings,
  opacityOf: (id: Id) => number,
  cubeStampOf: (id: Id) => number | null,
  regionOf: (id: Id) => DetailRegionDraw | null,
  tier: Tier,
  pipelinesReady: boolean,
): string {
  const fields = ids.map((id) => {
    const s = settingsOf(id);
    return [
      id,
      s.enabled,
      s.intensity,
      s.contrast,
      s.densityScale,
      s.paletteId,
      s.trim,
      s.exposure,
      s.showLevels,
      opacityOf(id),
      cubeStampOf(id),
      regionOf(id),
    ];
  });
  // JSON prints each number in its shortest round-trip form: exact, like `String(n)`.
  return JSON.stringify([tier, pipelinesReady, fields]);
}
