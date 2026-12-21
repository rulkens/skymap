/**
 * `lib/extinction.wesl` hand-mirrors the slice edges and τ scales of `extinctionSlices.ts`
 * (`?static` linking injects no values), and the march and the star shaders both decode
 * through it. The round trip runs through the TS port in `tests/helpers/extinction/`.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  EXTINCTION_SLICE_EDGES_PC,
  EXTINCTION_TAU_MAX_COLUMN,
  EXTINCTION_TAU_MAX_SLICE,
} from '../../../../src/data/rendering/extinctionSlices.constants';
import {
  extinctionBracket,
  extinctionPack,
  extinctionTauIn,
  extinctionTauColumn,
  extinctionTauSlice,
} from '../../../helpers/extinction/extinctionWgslPort';

const SOURCE = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/lib/extinction.wesl'),
  'utf-8',
);

const scalar = (name: string): number => {
  const match = new RegExp(`const\\s+${name}\\s*:\\s*(?:f32|u32)\\s*=\\s*([0-9.]+)[uf]?\\s*;`).exec(
    SOURCE,
  );
  expect(match, `${name} not found in extinction.wesl`).not.toBeNull();
  return parseFloat(match![1]!);
};

describe('lib/extinction.wesl ↔ extinctionSlices.ts', () => {
  it('mirrors the slice edges, in order, to f32 precision', () => {
    const block = /const\s+EXTINCTION_SLICE_EDGES_PC\s*=\s*array<f32,\s*(\w+)>\(([^)]*)\);/.exec(
      SOURCE,
    );
    expect(block, 'EXTINCTION_SLICE_EDGES_PC not found').not.toBeNull();
    const edges = block![2]!
      .split(',')
      .filter((s) => s.trim() !== '')
      .map(parseFloat);
    expect(scalar('EXTINCTION_SLICE_COUNT')).toBe(EXTINCTION_SLICE_EDGES_PC.length);
    expect(edges).toHaveLength(EXTINCTION_SLICE_EDGES_PC.length);
    edges.forEach((edge, i) => {
      expect(Math.abs(edge / EXTINCTION_SLICE_EDGES_PC[i]! - 1)).toBeLessThan(1e-6);
    });
  });

  it('mirrors both τ scales', () => {
    expect(scalar('EXTINCTION_TAU_MAX_SLICE')).toBe(EXTINCTION_TAU_MAX_SLICE);
    expect(scalar('EXTINCTION_TAU_MAX_COLUMN')).toBe(EXTINCTION_TAU_MAX_COLUMN);
  });
});

describe('extinction pack and decode', () => {
  const sliceStep = Math.log1p(EXTINCTION_TAU_MAX_SLICE) / 255;
  const count = EXTINCTION_SLICE_EDGES_PC.length;

  it.each([0, 0.1, 1, 10])('recovers τ = %s within half a code step', (tau) => {
    const texel = extinctionPack(new Array<number>(count).fill(tau), tau, 0);
    for (let slice = 0; slice < count; slice++) {
      const codeError = Math.abs(Math.log1p(extinctionTauSlice(texel, slice)) - Math.log1p(tau));
      expect(codeError).toBeLessThanOrEqual(sliceStep / 2 + 1e-12);
    }
    const column = extinctionTauColumn(texel);
    if (tau === 0) expect(column).toBe(0);
    else expect(Math.abs(column / tau - 1)).toBeLessThan(1e-3);
  });

  // Mask byte 255 is jitter 1, dither 1 · 255/256 − 0.5 in the march: code 0 must stay τ = 0, or
  // every texel the ray crosses no dust in dims its stars by one code.
  it('keeps τ = 0 at code 0 under the largest dither the march hands', () => {
    const texel = extinctionPack(new Array<number>(count).fill(0), 0, 0.49609375);
    expect(texel).toEqual([0, 0, 0, 0]);
  });

  it('keeps every slice in its own byte, nearest edge first', () => {
    const taus = Array.from({ length: count }, (_, slice) => slice * 0.5);
    const texel = extinctionPack(taus, 25, 0.49);
    taus.forEach((tau, slice) => {
      const codeError = Math.abs(Math.log1p(extinctionTauSlice(texel, slice)) - Math.log1p(tau));
      expect(codeError).toBeLessThanOrEqual(sliceStep);
    });
    expect(Math.abs(extinctionTauColumn(texel) / 25 - 1)).toBeLessThan(1e-3);
  });

  it('interpolates τ monotonically from the eye out past the last edge', () => {
    const taus = Array.from({ length: count }, (_, slice) => 0.02 * 1.6 ** slice);
    const texel = extinctionPack(taus, 11, 0);
    const lastEdge = EXTINCTION_SLICE_EDGES_PC[count - 1]!;
    let previous = -Infinity;
    for (let distancePc = 0; distancePc < lastEdge * 2; distancePc = distancePc * 1.01 + 0.01) {
      const tau = extinctionTauIn(texel, extinctionBracket(distancePc));
      expect(tau).toBeGreaterThanOrEqual(previous);
      previous = tau;
    }
    expect(extinctionTauIn(texel, extinctionBracket(0))).toBe(0);
    expect(previous).toBe(extinctionTauColumn(texel));
  });
});

// The aggregates resolve the bracket once per blob and decode it per fragment; the reference
// below finds the bracket by a linear scan, not the log, so an off-by-one slice shows.
describe('extinction bracket split', () => {
  const edges = EXTINCTION_SLICE_EDGES_PC;
  const count = edges.length;
  const taus = Array.from({ length: count }, (_, slice) => 0.03 * 1.7 ** slice);
  const texel = extinctionPack(taus, 13, 0);

  function referenceTau(eyeDistPc: number): number {
    const distancePc = Math.max(eyeDistPc, 0);
    if (distancePc >= edges[count - 1]!) return extinctionTauColumn(texel);
    const knots = [0, ...edges];
    const values = [0, ...taus.map((_, slice) => extinctionTauSlice(texel, slice))];
    const i = knots.findIndex((knot, k) => distancePc >= knot && distancePc < knots[k + 1]!);
    const t = (distancePc - knots[i]!) / (knots[i + 1]! - knots[i]!);
    return values[i]! + (values[i + 1]! - values[i]!) * t;
  }

  const distances = [
    -1,
    0,
    edges[0]! / 3,
    ...edges.flatMap((edge, i) => [
      edge * (1 - 1e-6),
      edge,
      edge * (1 + 1e-6),
      edge * 1.3 ** (i % 3),
    ]),
    edges[count - 1]! * 10,
  ];

  it.each(distances)('reproduces τ at %s pc', (distancePc) => {
    const tau = extinctionTauIn(texel, extinctionBracket(distancePc));
    expect(tau).toBeCloseTo(referenceTau(distancePc), 12);
  });

  it('reads the full column, exactly, past the last edge', () => {
    expect(extinctionTauIn(texel, extinctionBracket(edges[count - 1]!))).toBe(
      extinctionTauColumn(texel),
    );
  });
});
