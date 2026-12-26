import type { AtmosphereParams } from '../../@types/atmosphere/AtmosphereParams';
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { MAX_CONSTITUENTS } from '../../data/atmosphere/maxConstituents.constants';

const UNUSED_SLOT = {
  scatter: [0, 0, 0] as Vec3,
  phaseG: 0,
  absorb: [0, 0, 0] as Vec3,
  scaleHeightKm: 0,
  centerKm: 0,
  widthKm: 0,
  profileKind: 0,
  phaseKind: 0,
};

/** `ScatteringParams` for `writeUniforms`: geometry plus the constituent list, padded to `MAX_CONSTITUENTS` slots. */
export function scatteringParamsValues(
  params: Pick<
    AtmosphereParams,
    'planetRadiusKm' | 'atmosphereTopKm' | 'groundAlbedo' | 'constituents'
  >,
) {
  const count = params.constituents.length;
  if (count > MAX_CONSTITUENTS) {
    throw new Error(
      `scatteringParamsValues: ${count} constituents exceeds MAX_CONSTITUENTS (${MAX_CONSTITUENTS})`,
    );
  }
  const slots = params.constituents.map((c) => ({
    scatter: c.scatter,
    phaseG: c.phase.kind === 'henyeyGreenstein' ? c.phase.g : 0,
    absorb: c.absorb,
    // A tent's scale height is never read, but it must be FINITE: a compiler that flattens
    // the profile branch into a `select` evaluates both sides, and `exp(-altitude / 0)` is the
    // indeterminate-value trap `densityTent`'s zero-width guard exists for. 1 is the cheapest.
    scaleHeightKm: c.profile.kind === 'exponential' ? c.profile.scaleHeightKm : 1,
    centerKm: c.profile.kind === 'tent' ? c.profile.centerKm : 0,
    widthKm: c.profile.kind === 'tent' ? c.profile.widthKm : 0,
    profileKind: c.profile.kind === 'tent' ? 1 : 0,
    phaseKind: c.phase.kind === 'henyeyGreenstein' ? 1 : 0,
  }));
  while (slots.length < MAX_CONSTITUENTS) slots.push(UNUSED_SLOT);
  return {
    groundAlbedo: params.groundAlbedo,
    planetRadiusKm: params.planetRadiusKm,
    atmosphereTopKm: params.atmosphereTopKm,
    constituentCount: count,
    constituents: slots,
  };
}
