import { galaxyDiameterKpc } from '../../../src/utils/math/galaxyDiameterKpc';
import { DEFAULT_GALAXY_DIAMETER_KPC } from '../../../src/utils/math/defaultGalaxyDiameterKpc';
import { absoluteMagnitude } from '../../../src/utils/math/absoluteMagnitude';
import { redshiftToDistanceMpc } from '../../../packages/shared/src/utils/math/redshiftToDistanceMpc';

/** A diameter from apparent B through Tully (1988), at the Hubble distance of z. null when B or z
 *  is unusable, so the build's default-diameter path (and its fallback flag) runs for every source
 *  alike: `galaxyDiameterKpc` signals a bad input with the default itself. */
export function tullyDiameterKpc(bmag: number, z: number): number | null {
  if (!Number.isFinite(bmag) || !Number.isFinite(z) || z <= 0) return null;
  const absB = absoluteMagnitude(bmag, redshiftToDistanceMpc(z));
  if (!Number.isFinite(absB)) return null;
  const d = galaxyDiameterKpc({ absMagBmag: absB });
  return d === DEFAULT_GALAXY_DIAMETER_KPC ? null : d;
}
