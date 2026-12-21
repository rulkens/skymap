/**
 * eyeRelativeOrbitBasisKm — one orbit's 3D ellipse basis as three padded
 * vec4s, row `row` of the `occCentre`, `occMajor` and `occMinor` columns, for the conic fragment's occlusion test, which
 * rebuilds the orbit point behind a pixel as `centre + s·A + t·B`.
 *
 * The eye is subtracted in f64 Mpc BEFORE the unit change — the seam
 * `bodyRelativePose` relies on: the shared heliocentric magnitude cancels
 * first, then only the remainder is scaled. Kilometres because eye-relative
 * Mpc magnitudes are denormal in f32 and some GPUs flush them to zero.
 */

import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { OrbitTrailColumns } from '../../services/gpu/renderers/bodies/@types/OrbitTrailColumns';
import { SCALE_UNITS } from '../../data/scaleUnits';

const MPC_TO_KM = SCALE_UNITS.MPC_TO_M * SCALE_UNITS.M_TO_KM;

export function eyeRelativeOrbitBasisKm(
  input: {
    readonly eyeMpc: Readonly<Vec3>;
    readonly centerMpc: Readonly<Vec3>;
    readonly semiMajorMpc: Readonly<Vec3>;
    readonly semiMinorMpc: Readonly<Vec3>;
  },
  out: Pick<OrbitTrailColumns, 'occCentre' | 'occMajor' | 'occMinor'>,
  row: number,
): void {
  const { eyeMpc, centerMpc, semiMajorMpc, semiMinorMpc } = input;
  const at = row * 4;
  const { occCentre, occMajor, occMinor } = out;
  occCentre[at] = (centerMpc[0] - eyeMpc[0]) * MPC_TO_KM;
  occCentre[at + 1] = (centerMpc[1] - eyeMpc[1]) * MPC_TO_KM;
  occCentre[at + 2] = (centerMpc[2] - eyeMpc[2]) * MPC_TO_KM;
  occMajor[at] = semiMajorMpc[0] * MPC_TO_KM;
  occMajor[at + 1] = semiMajorMpc[1] * MPC_TO_KM;
  occMajor[at + 2] = semiMajorMpc[2] * MPC_TO_KM;
  occMinor[at] = semiMinorMpc[0] * MPC_TO_KM;
  occMinor[at + 1] = semiMinorMpc[1] * MPC_TO_KM;
  occMinor[at + 2] = semiMinorMpc[2] * MPC_TO_KM;
}
