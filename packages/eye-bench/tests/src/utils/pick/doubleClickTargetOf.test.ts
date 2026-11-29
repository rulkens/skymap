/** What a double-click hits: the fovea only where it can be seen, the eye elsewhere, else nothing. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { doubleClickTargetOf } from '../../../../src/utils/pick/doubleClickTargetOf';

const PIT: Vec3 = [0, 0, -23];
const NO_CUT = [0, 0, 0, 0] as const;
const SHELL = Float32Array.from({ length: 90 }, (_, i) => (i < 18 ? Number.NaN : 11.8));
const openings = { shellRadiiMm: SHELL, pupilZMm: -4.4, pupilRadiusMm: 2, clipPlane: NO_CUT };
const ray = (origin: Vec3, toward: Vec3) => {
  const d = [toward[0] - origin[0], toward[1] - origin[1], toward[2] - origin[2]];
  const size = Math.hypot(d[0]!, d[1]!, d[2]!);
  return { origin, dir: [d[0]! / size, d[1]! / size, d[2]! / size] as Vec3 };
};

describe('doubleClickTargetOf', () => {
  it('finds the fovea through the pupil, and within the OCT patch only', () => {
    expect(doubleClickTargetOf(ray([0, 0, 60], PIT), openings)).toBe('fovea');
    expect(doubleClickTargetOf(ray([0, 0, 60], [1, 0.5, -23]), openings)).toBe('fovea');
    expect(doubleClickTargetOf(ray([0, 0, 60], [3, 0, -22.5]), openings)).toBe('eye');
  });

  it('does not see the fovea through the iris or the sclera', () => {
    expect(doubleClickTargetOf(ray([30, 0, 60], PIT), openings)).toBe('eye');
    expect(doubleClickTargetOf(ray([30, 0, -12], PIT), openings)).toBe('eye');
  });

  it('sees it through the cut, and from inside the eye', () => {
    const cutAwayPlusX = { ...openings, clipPlane: [1, 0, 0, 0] as const };
    expect(doubleClickTargetOf(ray([30, 0, -12], PIT), cutAwayPlusX)).toBe('fovea');
    expect(doubleClickTargetOf(ray([0, 0, -21], PIT), openings)).toBe('fovea');
  });

  it('asks for nothing when the ray misses the eye', () => {
    expect(doubleClickTargetOf(ray([0, 0, 60], [40, 0, -12]), openings)).toBeNull();
  });
});
