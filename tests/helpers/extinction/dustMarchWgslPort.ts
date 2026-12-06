/**
 * A line-for-line TS port of `shaders/dustExtinction/fragment.wesl`'s march: the box clip, the
 * stratified steps, the decode, the τ accumulation and the edge recording. The texture read is the
 * caller's `codeAt`. It mirrors the WGSL, so a change to one side needs the same here.
 */
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import { EXTINCTION_SLICE_EDGES_PC } from '../../../src/data/rendering/extinctionSlices';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import { ZGR23_TO_AV } from '../../../tools/volumes/dust/data/zgr23ToAv';

type DustMarchInput = {
  /** The eye in the box's local [0,1]³. */
  readonly origin: Readonly<Vec3>;
  /** Local units per world Mpc along the ray (not renormalized, as the WGSL). */
  readonly dir: Readonly<Vec3>;
  readonly steps: number;
  /** The mask value, in [0, 1). */
  readonly jitter: number;
  readonly densityScale: number;
  /** sampleVolume's filtered code at a local position, in [0, 1]. */
  readonly codeAt: (pos: Vec3, tMpc: number) => number;
  /** The uniform block's `logPeak`. */
  readonly logPeak: number;
};

function intersectAabb(origin: Readonly<Vec3>, dir: Readonly<Vec3>): [number, number] {
  let tMin = -Infinity;
  let tMax = Infinity;
  for (let a = 0; a < 3; a++) {
    const low = (0 - origin[a]!) / dir[a]!;
    const high = (1 - origin[a]!) / dir[a]!;
    tMin = Math.max(tMin, Math.min(low, high));
    tMax = Math.min(tMax, Math.max(low, high));
  }
  return [Math.max(tMin, 0), tMax];
}

export function dustMarch(input: DustMarchInput): { taus: number[]; column: number } {
  const { origin, dir, steps, jitter, densityScale, codeAt, logPeak } = input;
  const { MPC_TO_PC } = SCALE_UNITS;
  const count = EXTINCTION_SLICE_EDGES_PC.length;
  const edgeMpc = (slice: number) => EXTINCTION_SLICE_EDGES_PC[slice]! / MPC_TO_PC;
  const taus = new Array<number>(count).fill(0);
  const [tMin, tMax] = intersectAabb(origin, dir);
  if (tMax <= tMin) return { taus, column: 0 };

  const stepMpc = (tMax - tMin) / steps;
  const tauPerRho = ZGR23_TO_AV * densityScale * stepMpc * MPC_TO_PC;
  let tau = 0;
  let slice = 0;
  while (slice < count && edgeMpc(slice) <= tMin) slice++;
  for (let stepIndex = 0; stepIndex < steps; stepIndex++) {
    const stepStart = tMin + stepIndex * stepMpc;
    const sampleDistance = stepStart + jitter * stepMpc;
    const code = codeAt(origin.map((o, a) => o + dir[a]! * sampleDistance) as Vec3, sampleDistance);
    const rho = Math.exp(code * logPeak) - 1;
    const stepEnd = stepStart + stepMpc;
    while (slice < count && edgeMpc(slice) < stepEnd) {
      const share = (edgeMpc(slice) - stepStart) / stepMpc;
      taus[slice] = tau + rho * tauPerRho * share;
      slice++;
    }
    tau += rho * tauPerRho;
  }
  for (; slice < count; slice++) taus[slice] = tau;
  return { taus, column: tau };
}
