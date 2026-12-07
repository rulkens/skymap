/**
 * The view from Earth must reproduce the build's dust column: the march (through its WGSL port in
 * `tests/helpers/extinction/`) over the 2-brick fixture, read as one r8 level the way the GPU
 * samples it, equals `dustColumnTau` from the Sun to every slice edge within one 8-bit code step.
 * A base-level read must too, decoded on the scale the runtime packs. Also pins the two constants
 * `dustExtinction/fragment.wesl` hand-mirrors.
 */
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

import type { Vec3 } from '../../../../packages/shared/src/@types/math/Vec3';
import type { DustBricks } from '../../../../tools/@types/volumes/DustBricks';
import {
  EXTINCTION_SLICE_EDGES_PC,
  EXTINCTION_TAU_MAX_SLICE,
} from '../../../../src/data/rendering/extinctionSlices';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';
import { VOLUME_BRICK_EDGE as E } from '../../../../src/data/volume/volumeBrickEdge';
import { DUST_MARCH_STEPS_BY_TIER } from '../../../../src/layers/interstellarDust/extinction/data/dustMarchStepsByTier';
import {
  DUST_EXTINCTION_UNIFORM_BYTES,
  packDustExtinctionUniforms,
} from '../../../../src/layers/interstellarDust/extinction/render/packDustExtinctionUniforms';
import type { DustOccupancy } from '../../../../src/layers/interstellarDust/volume/@types/DustOccupancy';
import { bakeDustOccupancy } from '../../../../src/layers/interstellarDust/volume/utils/bakeDustOccupancy';
import { dustColumnTau } from '../../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../../tools/volumes/dust/readDustBricks';
import { ZGR23_TO_AV } from '../../../../tools/volumes/dust/data/zgr23ToAv';
import { encodeVolumeLevel } from '../../../../tools/volumes/utils/encodeVolumeLevel';
import { dustAxisParts } from '../../../../tools/volumes/utils/dustAxisParts';
import { dustMarch } from '../../../helpers/extinction/dustMarchWgslPort';
import {
  DUST_FIXTURE_ID,
  writeDustBrickFixture,
} from '../../../helpers/volumes/writeDustBrickFixture';
import { weslStructLayout } from '../../../helpers/wesl/weslStructLayout';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/dustExtinction/fragment.wesl'),
  'utf-8',
);

const scalar = (name: string): number => {
  const match = new RegExp(`const\\s+${name}\\s*:\\s*f32\\s*=\\s*([0-9.]+)\\s*;`).exec(SOURCE);
  expect(match, `${name} not found in dustExtinction/fragment.wesl`).not.toBeNull();
  return parseFloat(match![1]!);
};

describe('dustExtinction/fragment.wesl constants', () => {
  it('mirrors ZGR23_TO_AV and MPC_TO_PC', () => {
    expect(scalar('ZGR23_TO_AV')).toBe(ZGR23_TO_AV);
    expect(scalar('MPC_TO_PC')).toBe(SCALE_UNITS.MPC_TO_PC);
  });
});

// textureSampleLevel on an r8unorm level at LOD 0: trilinear over codes at texel centres,
// clamp-to-edge, in the stored box's local [0,1]³; the filtered code, as sampleVolume returns it.
function filteredCode(
  dims: Readonly<Vec3>,
  code: (x: number, y: number, z: number) => number,
): (pos: Vec3) => number {
  return (pos) => {
    const u = pos.map((p, a) => Math.min(Math.max(p * dims[a]! - 0.5, 0), dims[a]! - 1));
    const i = u.map((v, a) => Math.min(Math.floor(v), dims[a]! - 2));
    const f = u.map((v, a) => v - i[a]!);
    let value = 0;
    for (let corner = 0; corner < 8; corner++) {
      const bit = [corner & 1, (corner >> 1) & 1, (corner >> 2) & 1];
      const weight = bit.reduce((w, b, a) => w * (b ? f[a]! : 1 - f[a]!), 1);
      value += weight * code(i[0]! + bit[0]!, i[1]! + bit[1]!, i[2]! + bit[2]!);
    }
    return value / 255;
  };
}

// Bricks per axis; z may run past `dims` in zero padding.
const gridOf = (dims: Vec3): Vec3 => dims.map((d) => Math.ceil(d / E)) as Vec3;

const brickCode =
  ({ dims, bricks }: DustBricks) =>
  (x: number, y: number, z: number): number => {
    const grid = gridOf(dims);
    const brick = ((z / E) | 0) * grid[0] * grid[1] + ((y / E) | 0) * grid[0] + ((x / E) | 0);
    return bricks[brick]![(z % E) * E * E + (y % E) * E + (x % E)]!;
  };

const uniformLayout = weslStructLayout(
  readFileSync(join(process.cwd(), 'src/services/gpu/shaders/dustExtinction/io.wesl'), 'utf-8'),
  'DustExtinctionUniforms',
  'uniform',
);

// The decode scale the runtime packs, read back at the struct's own field offset.
function packedLogPeak(nativePeak: number): number {
  const out = new Float32Array(DUST_EXTINCTION_UNIFORM_BYTES / 4);
  packDustExtinctionUniforms(out, {
    invViewProj: new Float32Array(16),
    invModelMatrix: new Float32Array(16),
    cameraPosWorld: [0, 0, 0],
    pxPerRad: 1,
    nativePeak,
    baseVoxelMpc: 1,
    steps: 1,
    densityScale: 1,
    supportRadiusMpc: 1,
  });
  return out[uniformLayout.fields.find((f) => f.name === 'logPeak')!.offset / 4]!;
}

// A step is radius / steps, so the 96 pc fixture gets a sphere its own size: under the map's 1250
// pc it would march about ten steps. It still holds every box exit the cases below reach.
const FIXTURE_RADIUS_PC = 100;

const sliceStep = Math.log1p(EXTINCTION_TAU_MAX_SLICE) / 255;
const codeError = (tau: number, reference: number) =>
  Math.abs(Math.log1p(tau) - Math.log1p(reference));

type MarchInput = Parameters<typeof dustMarch>[0];

// The fixture's own skip map, by the archive's rule: a brick of all-zero codes is empty.
const occupancyOf = (dust: DustBricks): DustOccupancy => ({
  grid: gridOf(dust.dims),
  codes: bakeDustOccupancy((b) => dust.bricks[b]!.every((code) => code === 0), gridOf(dust.dims)),
});

// The march from the Sun along `unit`, read through `codeAt` at the stored box's level 0.
function sunMarch(
  dust: DustBricks,
  unit: Vec3,
  codeAt: MarchInput['codeAt'],
  overrides: Partial<MarchInput> = {},
): ReturnType<typeof dustMarch> {
  const extentPc = dust.dims.map((d) => d * dust.voxelPc) as Vec3;
  return dustMarch({
    origin: dust.boxLoPc.map((lo, a) => -lo / extentPc[a]!) as Vec3,
    dir: unit.map((c, a) => (c * SCALE_UNITS.MPC_TO_PC) / extentPc[a]!) as Vec3,
    eye: [0, 0, 0],
    rayDir: unit,
    supportRadiusMpc: FIXTURE_RADIUS_PC / SCALE_UNITS.MPC_TO_PC,
    steps: DUST_MARCH_STEPS_BY_TIER.medium,
    // dustColumnTau samples step midpoints.
    jitter: 0.5,
    densityScale: 1,
    occupancy: occupancyOf(dust),
    skipMargin: dust.dims.map((d) => 0.5 / d) as Vec3,
    codeAt,
    logPeak: packedLogPeak(dust.nativePeak),
    ...overrides,
  });
}

// The march against dustColumnTau at every slice edge and the box exit, both cut at the support
// sphere's radius.
function expectSunMarchMatches(
  dust: DustBricks,
  unit: Vec3,
  codeAt: MarchInput['codeAt'],
  overrides: Partial<MarchInput> = {},
): void {
  const { taus, column } = sunMarch(dust, unit, codeAt, overrides);
  const radiusPc =
    (overrides.supportRadiusMpc ?? FIXTURE_RADIUS_PC / SCALE_UNITS.MPC_TO_PC) *
    SCALE_UNITS.MPC_TO_PC;
  const columnTo = (pc: number) =>
    dustColumnTau(dust, unit.map((c) => c * Math.min(pc, radiusPc)) as Vec3);
  EXTINCTION_SLICE_EDGES_PC.forEach((edgePc, slice) => {
    expect(codeError(taus[slice]!, columnTo(edgePc)), `edge ${edgePc} pc`).toBeLessThanOrEqual(
      sliceStep,
    );
  });
  expect(codeError(column, columnTo(1e5))).toBeLessThan(sliceStep);
}

const dir = mkdtempSync(join(tmpdir(), 'dust-march-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));
const regionCode = filteredCode(dust.dims, brickCode(dust));

describe('the extinction march from the Sun', () => {
  it.each([
    ['through the cloud', [1, 0, 0]],
    ['through the empty brick', [-1, 0, 0]],
    ['obliquely, out through a side face', [0.8, 0.5, -0.33]],
  ] as const)('matches dustColumnTau at every slice edge, %s', (_label, direction) => {
    const length = Math.hypot(...direction);
    expectSunMarchMatches(dust, direction.map((c) => c / length) as Vec3, regionCode);
  });

  // The cloud runs out to the box face at 96 pc; a 60 pc sphere must end the column inside it.
  it('ends the column at the support sphere inside the box', () => {
    expectSunMarchMatches(dust, [1, 0, 0], regionCode, {
      supportRadiusMpc: 60 / SCALE_UNITS.MPC_TO_PC,
    });
  });

  it('marches the full count only on a chord as long as the radius', () => {
    const stepsAlong = (unit: Vec3) => {
      let reads = 0;
      sunMarch(dust, unit, () => (reads++, 0), {
        supportRadiusMpc: 96 / SCALE_UNITS.MPC_TO_PC,
        steps: 64,
        occupancy: { grid: [1, 1, 1], codes: new Uint8Array(1) },
      });
      return reads;
    };
    // +x leaves box and 96 pc sphere together; +y leaves the box at 48 pc, half the radius.
    expect(stepsAlong([1, 0, 0])).toBe(64);
    expect(stepsAlong([0, 1, 0])).toBe(32);
  });

  // Brick 0 is empty: past the margin its reads are all 0, so jumping them changes no bit.
  it.each([
    ['through the cloud', [1, 0, 0]],
    ['through the empty brick', [-1, 0, 0]],
    ['obliquely, out through a side face', [0.8, 0.5, -0.33]],
  ] as const)('skips the empty brick to the same τ as the plain march, %s', (_label, direction) => {
    const length = Math.hypot(...direction);
    const unit = direction.map((c) => c / length) as Vec3;
    let skipped = 0;
    let plain = 0;
    const skipping = sunMarch(dust, unit, (pos) => (skipped++, regionCode(pos)));
    const marched = sunMarch(dust, unit, (pos) => (plain++, regionCode(pos)), {
      occupancy: { grid: gridOf(dust.dims), codes: new Uint8Array(2) },
    });
    expect(skipping).toEqual(marched);
    if (unit[0] < 0) expect(skipped).toBeLessThan(plain / 4);
  });

  // Dust from the face on: trilinear reads take half a voxel of it into the empty brick.
  it('still reads the margin an empty brick takes from dust at its face', () => {
    const dims: Vec3 = [2 * E, E, E];
    const values = new Float32Array(dims[0] * dims[1] * dims[2]).fill(0.01, E * E * E);
    const faceDust: DustBricks = {
      ...dust,
      nativePeak: 0.01,
      bricks: [0, 1].map((bx) =>
        encodeVolumeLevel(values, dims, { originVox: [bx * E, 0, 0], dims: [E, E, E] }, 0.01, 0),
      ),
    };
    const code = filteredCode(dims, brickCode(faceDust));
    const skipping = sunMarch(faceDust, [-1, 0, 0], code);
    expect(skipping.column).toBeGreaterThan(0);
    expect(skipping).toEqual(
      sunMarch(faceDust, [-1, 0, 0], code, {
        occupancy: { grid: [2, 1, 1], codes: new Uint8Array(2) },
      }),
    );
  });

  it('reaches a real column through the cloud', () => {
    expect(sunMarch(dust, [1, 0, 0], regionCode).column).toBeGreaterThan(2);
  });

  // The bake codes every level against the native peak, and a level's own peak sits below it (a
  // block mean flattens cores): here a core 8x the cloud, off the ray, gives L1 a peak under 1/4.
  it('matches dustColumnTau through base level 1, with no detail region', () => {
    const dims: Vec3 = [2 * E, E, E];
    const cloud = 0.01;
    const values = new Float32Array(dims[0] * dims[1] * dims[2]); // C-order, x slowest
    // The cloud face at 12 pc sits on an L1 texel edge, so both levels' filtered faces agree.
    for (let x = 0; x < dims[0]; x++) {
      if (-95 + 2 * x > 12) values.fill(cloud, x * E * E, (x + 1) * E * E);
    }
    values[(dims[0] - 1) * E * E] = 8 * cloud;
    const nativePeak = 8 * cloud;
    const half: Vec3 = [E, E / 2, E / 2];
    const l1 = new Float32Array(half[0] * half[1] * half[2]);
    for (let x = 0; x < half[0]; x++)
      for (let y = 0; y < half[1]; y++)
        for (let z = 0; z < half[2]; z++) {
          let sum = 0;
          for (let o = 0; o < 8; o++) {
            const [ox, oy, oz] = [o & 1, (o >> 1) & 1, (o >> 2) & 1];
            sum += values[(2 * x + ox) * E * E + (2 * y + oy) * E + 2 * z + oz]!;
          }
          l1[x * half[1] * half[2] + y * half[2] + z] = sum / 8;
        }
    const native: DustBricks = {
      boxLoPc: [-96, -48, -48],
      voxelPc: 2,
      dims,
      ...dustAxisParts(dims),
      nativePeak,
      bricks: [0, 1].map((bx) =>
        encodeVolumeLevel(
          values,
          dims,
          { originVox: [bx * E, 0, 0], dims: [E, E, E] },
          nativePeak,
          0,
        ),
      ),
    };
    const l1Codes = encodeVolumeLevel(
      l1,
      half,
      { originVox: [0, 0, 0], dims: half },
      nativePeak,
      0,
    );
    const l1Code = filteredCode(half, (x, y, z) => l1Codes[x + half[0] * (y + half[1] * z)]!);
    expectSunMarchMatches(native, [1, 0, 0], l1Code, {
      skipMargin: half.map((d) => 0.5 / d) as Vec3,
    });
  });
});
