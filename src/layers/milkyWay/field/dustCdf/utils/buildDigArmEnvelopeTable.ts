/**
 * buildDigArmEnvelopeTable — `buildDigVeil.ts`'s `buildArmProximityEnvelope`,
 * re-expressed as a packed per-(ring,arm) table instead of a
 * `(radius, angle) => number` closure: `ismMapDustCdfScan.wesl`'s
 * `armBiased` weight mode needs the closure's own per-ring intermediates
 * (ridgeAngle/weight/invSigma) as DATA to evaluate per-texel in-shader. Same
 * math as that closure's `refresh(radius)`, but recomputed once per ring
 * here rather than cached against a single last radius, since this runs
 * once per CDF-scan dispatch, not once per placed particle.
 */
import { armAgeWeight } from '../../arms/utils/dustLaneFeatures';
import { armRidgeAngle } from '../../arms/utils/armRidgeAngle';
import { ismMapRingRadius } from '../../../../../utils/galaxy/ismMapRingRadius';
import type { GalaxyDescription } from '../../../../../@types/galaxy/GalaxyDescription';
import type { GalaxyFieldTuning } from '../../mixture/@types/GalaxyFieldTuning';
import type { IsmMapCdfArmEnvelope } from '../@types/IsmMapCdfArmEnvelope';
import { armFadeEnvelope } from '../../arms/utils/armFadeEnvelope';
import { armCrossSigma } from '../../arms/utils/armCrossSigma';

export function buildDigArmEnvelopeTable(
  geometry: GalaxyDescription,
  tuning: GalaxyFieldTuning,
  grid: { readonly rings: number; readonly rMin: number; readonly rMax: number },
): IsmMapCdfArmEnvelope {
  const arms = geometry.arms;
  const armCount = arms.length;

  const ageWeights = arms.map((arm) => armAgeWeight(arm));
  const maxAgeWeight = Math.max(...ageWeights);

  const size = grid.rings * armCount;
  const ridgeAngle = new Float32Array(size);
  const weight = new Float32Array(size);
  const invSigma = new Float32Array(size);
  for (let ring = 0; ring < grid.rings; ring++) {
    const radius = ismMapRingRadius(ring, grid.rings, grid.rMin, grid.rMax);
    const logR = Math.log(radius / geometry.armStartRadius);
    const sigma = armCrossSigma(radius, geometry, tuning);
    const ringInvSigma = sigma > 0 ? 1 / sigma : 0;
    for (let a = 0; a < armCount; a++) {
      const arm = arms[a]!;
      const at = ring * armCount + a;
      ridgeAngle[at] = armRidgeAngle(logR, geometry, arm);
      weight[at] = (ageWeights[a]! / maxAgeWeight) * armFadeEnvelope(radius, geometry, arm);
      invSigma[at] = ringInvSigma;
    }
  }
  return { ridgeAngle, weight, invSigma };
}
