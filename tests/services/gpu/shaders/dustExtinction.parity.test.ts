/**
 * The view from Earth must reproduce the build's dust column: the march (through its WGSL port in
 * `tests/helpers/extinction/`) over the 2-brick fixture, read as one r8 level the way the GPU
 * samples it, equals `dustColumnTau` from the Sun to every slice edge within one 8-bit code step.
 * Also pins the two constants `dustExtinction/fragment.wesl` hand-mirrors.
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
import { dustColumnTau } from '../../../../tools/volumes/dust/dustColumnTau';
import { readDustBricks } from '../../../../tools/volumes/dust/readDustBricks';
import { ZGR23_TO_AV } from '../../../../tools/volumes/dust/data/zgr23ToAv';
import { dustMarch } from '../../../helpers/extinction/dustMarchWgslPort';
import {
  DUST_FIXTURE_ID,
  writeDustBrickFixture,
} from '../../../helpers/volumes/writeDustBrickFixture';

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

// textureSampleLevel on the r8unorm level at LOD 0: trilinear over codes at texel centres,
// clamp-to-edge, in the stored box's local [0,1]³; decoded after filtering, as the WGSL does.
function densityOf(dust: DustBricks): (pos: Vec3) => number {
  const { dims, grid, bricks, nativePeak } = dust;
  const code = (x: number, y: number, z: number): number => {
    const brick = ((z / E) | 0) * grid[0] * grid[1] + ((y / E) | 0) * grid[0] + ((x / E) | 0);
    return bricks[brick]![(z % E) * E * E + (y % E) * E + (x % E)]!;
  };
  const logPeak = Math.log1p(nativePeak);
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
    return Math.exp((value / 255) * logPeak) - 1;
  };
}

const dir = mkdtempSync(join(tmpdir(), 'dust-march-'));
writeDustBrickFixture(dir);
const dust = readDustBricks(dir, DUST_FIXTURE_ID);
afterAll(() => rmSync(dir, { recursive: true }));

describe('the extinction march from the Sun', () => {
  const extentPc = dust.dims.map((d) => d * dust.voxelPc) as Vec3;
  const sliceStep = Math.log1p(EXTINCTION_TAU_MAX_SLICE) / 255;

  it.each([
    ['through the cloud', [1, 0, 0]],
    ['through the empty brick', [-1, 0, 0]],
    ['obliquely, out through a side face', [0.8, 0.5, -0.33]],
  ] as const)('matches dustColumnTau at every slice edge, %s', (_label, direction) => {
    const length = Math.hypot(...direction);
    const unit = direction.map((c) => c / length) as Vec3;
    const { taus, column } = dustMarch({
      origin: dust.boxLoPc.map((lo, a) => -lo / extentPc[a]!) as Vec3,
      dir: unit.map((c, a) => (c * SCALE_UNITS.MPC_TO_PC) / extentPc[a]!) as Vec3,
      steps: DUST_MARCH_STEPS_BY_TIER.medium,
      // dustColumnTau samples step midpoints.
      jitter: 0.5,
      densityScale: 1,
      densityAt: densityOf(dust),
    });
    const codeError = (tau: number, reference: number) =>
      Math.abs(Math.log1p(tau) - Math.log1p(reference));
    EXTINCTION_SLICE_EDGES_PC.forEach((edgePc, slice) => {
      const reference = dustColumnTau(dust, unit.map((c) => c * edgePc) as Vec3);
      expect(codeError(taus[slice]!, reference), `edge ${edgePc} pc`).toBeLessThanOrEqual(
        sliceStep,
      );
    });
    expect(codeError(column, dustColumnTau(dust, unit.map((c) => c * 1e5) as Vec3))).toBeLessThan(
      sliceStep,
    );
  });

  it('reaches a real column through the cloud', () => {
    const { column } = dustMarch({
      origin: dust.boxLoPc.map((lo, a) => -lo / extentPc[a]!) as Vec3,
      dir: [SCALE_UNITS.MPC_TO_PC / extentPc[0], 0, 0],
      steps: DUST_MARCH_STEPS_BY_TIER.medium,
      jitter: 0.5,
      densityScale: 1,
      densityAt: densityOf(dust),
    });
    expect(column).toBeGreaterThan(2);
  });
});
