/** What the eye hides: the sclera, the iris outside the pupil; what it shows: the cornea, the cut, its inside. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../../shared/src/@types/math/Vec3';
import { isSightLineOpen } from '../../../../src/utils/pick/isSightLineOpen';
import { sightShellRadii } from '../../../../src/utils/pick/sightShellRadii';

const NO_CUT = [0, 0, 0, 0] as const;
// A spherical shell 11.8 mm out, open in the cornea's cone (polar angle under 36°).
const SHELL = Float32Array.from({ length: 90 }, (_, i) => (i < 18 ? Number.NaN : 11.8));
const openings = { shellRadiiMm: SHELL, pupilZMm: -4.4, pupilRadiusMm: 2, clipPlane: NO_CUT };
const FRONT: Vec3 = [0, 0, 60];
const FOVEA: Vec3 = [0, 0, -23];
const SCLERA_PLUS_X: Vec3 = [12.17, 0, -12.25];
const BEHIND_GLOBE: Vec3 = [0, 0, -40];

describe('isSightLineOpen', () => {
  it('sees through the cornea and the pupil, not through the iris', () => {
    expect(isSightLineOpen(FRONT, [0, -1.1, -4.3], openings)).toBe(true);
    expect(isSightLineOpen(FRONT, FOVEA, openings)).toBe(true);
    expect(isSightLineOpen(FRONT, [4, 0, -22], openings)).toBe(false);
  });

  it('sees the sclera from its own side only, and nothing behind the globe', () => {
    expect(isSightLineOpen([60, 0, -12.25], SCLERA_PLUS_X, openings)).toBe(true);
    expect(isSightLineOpen([-60, 0, -12.25], SCLERA_PLUS_X, openings)).toBe(false);
    expect(isSightLineOpen(FRONT, BEHIND_GLOBE, openings)).toBe(false);
  });

  it('sees the inside through the cut, and from inside the eye', () => {
    const retinaMinusX: Vec3 = [-11, 0, -12.25];
    expect(isSightLineOpen([60, 0, -12.25], retinaMinusX, openings)).toBe(false);
    const cutAwayPlusX = { ...openings, clipPlane: [1, 0, 0, 0] as const };
    expect(isSightLineOpen([60, 0, -12.25], retinaMinusX, cutAwayPlusX)).toBe(true);
    expect(isSightLineOpen([0, 0, -20], FOVEA, openings)).toBe(true);
    expect(isSightLineOpen([0, 0, -20], SCLERA_PLUS_X, openings)).toBe(false);
    expect(isSightLineOpen([0, 0, -20], BEHIND_GLOBE, openings)).toBe(false);
  });

  it('follows a shell that is no sphere: a front sclera anchor shows, its back stays hidden', () => {
    const narrowFront = SHELL.map((r, i) => (i < 30 ? r - 0.6 : r));
    const frontSclera: Vec3 = [0, 11.5 * Math.sin(0.8), -12.25 + 11.5 * Math.cos(0.8)];
    expect(isSightLineOpen([0, 60, 20], frontSclera, openings)).toBe(false);
    const fitted = { ...openings, shellRadiiMm: narrowFront };
    expect(isSightLineOpen([0, 60, 20], frontSclera, fitted)).toBe(true);
    expect(isSightLineOpen([0, -60, -40], frontSclera, fitted)).toBe(false);
    // Behind the pupil plane: the line crosses that plane just outside the sclera, not on the iris.
    const lowSclera: Vec3 = [11.4 * Math.sin(0.96), 0, -12.25 + 11.4 * Math.cos(0.96)];
    expect(isSightLineOpen(FRONT, lowSclera, fitted)).toBe(true);
  });
});

describe('sightShellRadii', () => {
  it('takes the least radius per 2° polar bin, less the inset, and leaves empty bins open', () => {
    const at = (polarDeg: number, r: number) => {
      const p = (polarDeg * Math.PI) / 180;
      return [r * Math.sin(p), 0, -12.25 + r * Math.cos(p)];
    };
    const positions = new Float32Array([...at(91, 12.2), ...at(91, 12), ...at(151, 12.1)]);
    const radii = sightShellRadii({ positions, normals: positions, indices: new Uint32Array() });
    expect(radii[45]).toBeCloseTo(11.7, 4);
    expect(radii[75]).toBeCloseTo(11.8, 4);
    expect(Number.isNaN(radii[10]!)).toBe(true);
  });
});
