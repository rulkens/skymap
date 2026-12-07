/**
 * A line-for-line TS port of `shaders/dustExtinction/fragment.wesl`'s march: the box and sphere
 * clips, the stratified steps, the empty-brick skip, the decode, the τ accumulation and the edge
 * recording. The texture
 * read is the caller's `codeAt`. It mirrors the WGSL, so a change to one side needs the same here.
 */
import type { Vec3 } from '../../../packages/shared/src/@types/math/Vec3';
import type { DustOccupancy } from '../../../src/layers/interstellarDust/volume/@types/DustOccupancy';
import { brickId } from '../../../src/utils/volume/brickId';
import { EXTINCTION_SLICE_EDGES_PC } from '../../../src/data/rendering/extinctionSlices';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import { raySphereRoots } from '../../../src/utils/math/raySphereRoots';
import { ZGR23_TO_AV } from '../../../tools/volumes/dust/data/zgr23ToAv';

type DustMarchInput = {
  /** The eye in the box's local [0,1]³. */
  readonly origin: Readonly<Vec3>;
  /** Local units per world Mpc along the ray (not renormalized, as the WGSL). */
  readonly dir: Readonly<Vec3>;
  /** The eye in world Mpc, Sun-relative, and the unit world ray the sphere clip reads. */
  readonly eye: Readonly<Vec3>;
  readonly rayDir: Readonly<Vec3>;
  readonly supportRadiusMpc: number;
  readonly steps: number;
  /** The mask value, in [0, 1). */
  readonly jitter: number;
  readonly densityScale: number;
  readonly occupancy: DustOccupancy;
  /** Local half-texel of the coarsest level `codeAt` reads. */
  readonly skipMargin: Readonly<Vec3>;
  /** sampleVolume's filtered code at a local position, in [0, 1]. */
  readonly codeAt: (pos: Vec3, tMpc: number) => number;
  /** The uniform block's `logPeak`. */
  readonly logPeak: number;
};

function intersectAabb(
  origin: Readonly<Vec3>,
  dir: Readonly<Vec3>,
  lo: Readonly<Vec3> = [0, 0, 0],
  hi: Readonly<Vec3> = [1, 1, 1],
): [number, number] {
  let tMin = -Infinity;
  let tMax = Infinity;
  for (let a = 0; a < 3; a++) {
    const low = (lo[a]! - origin[a]!) / dir[a]!;
    const high = (hi[a]! - origin[a]!) / dir[a]!;
    tMin = Math.max(tMin, Math.min(low, high));
    tMax = Math.min(tMax, Math.max(low, high));
  }
  return [Math.max(tMin, 0), tMax];
}

export function dustMarch(input: DustMarchInput): { taus: number[]; column: number } {
  const {
    origin,
    dir,
    eye,
    rayDir,
    supportRadiusMpc,
    steps,
    jitter,
    densityScale,
    occupancy,
    skipMargin,
    codeAt,
    logPeak,
  } = input;
  const { MPC_TO_PC } = SCALE_UNITS;
  const count = EXTINCTION_SLICE_EDGES_PC.length;
  const edgeMpc = (slice: number) => EXTINCTION_SLICE_EDGES_PC[slice]! / MPC_TO_PC;
  const taus = new Array<number>(count).fill(0);
  const boxRange = intersectAabb(origin, dir);
  const sphereRange = raySphereRoots(eye, rayDir, [0, 0, 0], supportRadiusMpc) ?? [-1, -1];
  const tMin = Math.max(boxRange[0], sphereRange[0]);
  const tMax = Math.min(boxRange[1], sphereRange[1]);
  if (tMax <= tMin) return { taus, column: 0 };

  const marchSteps = Math.min(steps, Math.ceil(((tMax - tMin) * steps) / supportRadiusMpc));
  const stepMpc = (tMax - tMin) / marchSteps;
  const tauPerRho = ZGR23_TO_AV * densityScale * stepMpc * MPC_TO_PC;
  let tau = 0;
  let slice = 0;
  while (slice < count && edgeMpc(slice) <= tMin) slice++;
  for (let stepIndex = 0; stepIndex < marchSteps; stepIndex++) {
    const stepStart = tMin + stepIndex * stepMpc;
    const sampleDistance = stepStart + jitter * stepMpc;
    const samplePos = origin.map((o, a) => o + dir[a]! * sampleDistance) as Vec3;
    const bricks = occupancy.grid;
    const brick = samplePos.map((p, a) =>
      Math.min(Math.max(Math.floor(p * bricks[a]!), 0), bricks[a]! - 1),
    ) as Vec3;
    const occupancyCode = occupancy.codes[brickId(brick, bricks)]!;
    if ((occupancyCode & 1) !== 0) {
      const face = (a: number, side: number) => (occupancyCode >> (1 + 2 * a + side)) & 1;
      const emptyLo = brick.map((b, a) => b / bricks[a]! + face(a, 0) * skipMargin[a]!) as Vec3;
      const emptyHi = brick.map(
        (b, a) => (b + 1) / bricks[a]! - face(a, 1) * skipMargin[a]!,
      ) as Vec3;
      if (samplePos.every((p, a) => p >= emptyLo[a]! && p <= emptyHi[a]!)) {
        const exitT = intersectAabb(origin, dir, emptyLo, emptyHi)[1];
        const resume = Math.min(
          Math.max(Math.floor((exitT - tMin) / stepMpc - jitter) + 1, stepIndex + 1),
          marchSteps,
        );
        const resumeStart = tMin + resume * stepMpc;
        while (slice < count && edgeMpc(slice) < resumeStart) taus[slice++] = tau;
        stepIndex = resume - 1;
        continue;
      }
    }
    const code = codeAt(samplePos, sampleDistance);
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
