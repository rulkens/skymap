/** Through a cut, a part's label joins its cut face: where the plane crosses the part faces a camera
 * on the removed side, so a part seen in section is named as squarely as one seen from outside. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeMeshPart } from '../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { EyeAnchor } from '../../../@types/anatomy/EyeAnchor';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { cutFaceTwinsOf } from '../../../src/anatomy/utils/cutFaceTwinsOf';
import { isPartShown } from '../../../src/anatomy/utils/isPartShown';
import { labelOpeningsOf } from '../../../src/anatomy/utils/labelOpeningsOf';
import { meshSectionAnchors } from '../../../src/anatomy/utils/meshSectionAnchors';
import { ringSectionAnchors } from '../../../src/anatomy/utils/ringSectionAnchors';
import { visibleAnchorsOf } from '../../../src/anatomy/utils/visibleAnchorsOf';
import { bodyFixedOf } from '../../../src/camera/utils/bodyFixedOf';
import { eyeViewOf } from '../../../src/camera/utils/eyeViewOf';
import { clipPlaneOf } from '../../../src/cut/utils/clipPlaneOf';
import { EYE_CENTRE_MM } from '../../../src/data/eyeBench.constants';
import { cameraOf } from '../../../src/params/utils/cameraOf';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';

const DEG = Math.PI / 180;
const CANVAS = {
  width: 3200,
  height: 1800,
  pxScale: 2,
  freePx: { x0: 0, y0: 0, x1: 3200, y1: 1800 },
};
// The repro link: yaw=90&pitch=0&dist=52&tx=-3&cut=x&cutmm=0, the camera on the removed +x side.
const view = eyeViewOf(
  bodyFixedOf(
    cameraOf({ ...defaultParamValues(), yawDeg: 90, pitchDeg: 0, distMm: 52, targetXMm: -3 }),
  ),
  2,
  CANVAS.width / CANVAS.height,
  [0, 0],
);
const CUT_X = clipPlaneOf({ normal: [1, 0, 0], offsetMm: 0 }, EYE_CENTRE_MM);
const NO_CUT = [0, 0, 0, 0] as const;
const SHELL = Float32Array.from({ length: 90 }, (_, i) => (i < 18 ? Number.NaN : 11.8));
const MARGIN = { centreRadiusMm: 2.25, centreZMm: -4.4, tubeRadiusMm: 0.25 };
const ALL = { eyeball: true } as never;

const ringOf = (radiusMm: number, zMm: number, normal: (a: number) => Vec3): EyeAnchor[] =>
  Array.from({ length: 8 }, (_, k) => {
    const a = 45 * k * DEG;
    return { at: [radiusMm * Math.cos(a), radiusMm * Math.sin(a), zMm], normal: normal(a) };
  });
// The sclera's ring at polar 60 degrees, outward normals; the iris's, along the axis behind the cornea.
const SCLERA = ringOf(9.98, -6.55, (a) => [0.79 * Math.cos(a), 0.79 * Math.sin(a), 0.62]);
const IRIS = ringOf(4.33, -4.01, () => [0, 0, 1]).map((anchor) => ({
  ...anchor,
  behindCornea: true as const,
}));
const FOVEA: EyeAnchor[] = [{ at: [0, 0, -23], normal: [0, 0, 1] }];

/** The most squarely seen candidate's facing, the label's alpha once it settles there; 0 for none.
 * The candidates as the host makes them: own anchors, their on-plane twins, then the section. */
const readable = (
  own: readonly EyeAnchor[],
  section: readonly EyeAnchor[],
  seenFrom = view,
  clipPlane: EyeOpenings['clipPlane'] = CUT_X,
): number => {
  const candidates = [...own, ...cutFaceTwinsOf(own, clipPlane), ...section];
  const seen = labelOpeningsOf(MARGIN, 2, clipPlane, seenFrom.cameraPosMm, SHELL);
  const visible = visibleAnchorsOf(candidates, seenFrom, CANVAS, (anchor) =>
    isPartShown(ALL, 'eyeball', anchor, seenFrom.cameraPosMm, seen),
  );
  return Math.max(0, ...visible.map((anchor) => anchor.facing));
};

/** A box `[x0, x1] × [y0, y1] × [z0, z1]` as a closed mesh: two triangles a side. */
const boxMesh = (min: Vec3, max: Vec3): EyeMeshPart => {
  const corners = Array.from({ length: 8 }, (_, i) => [
    i & 1 ? max[0] : min[0],
    i & 2 ? max[1] : min[1],
    i & 4 ? max[2] : min[2],
  ]);
  const quads = [
    [0, 1, 3, 2],
    [4, 6, 7, 5],
    [0, 4, 5, 1],
    [2, 3, 7, 6],
    [0, 2, 6, 4],
    [1, 5, 7, 3],
  ];
  return {
    positions: Float32Array.from(corners.flat()),
    normals: new Float32Array(24),
    indices: Uint32Array.from(quads.flatMap(([a, b, c, d]) => [a!, b!, c!, a!, c!, d!])),
  };
};

describe('labels in the side view through cut=x', () => {
  it('sees none of the crossed parts by their own surface anchors (the fault)', () => {
    expect(readable(SCLERA, [])).toBe(0);
    expect(readable(IRIS, [])).toBe(0);
  });

  it('names a ring part fully where the plane crosses its ring', () => {
    expect(readable(SCLERA, ringSectionAnchors(SCLERA, CUT_X))).toBe(1);
    expect(readable(IRIS, ringSectionAnchors(IRIS, CUT_X))).toBe(1);
  });

  it('names a point part lying on the plane fully, not at its grazing own normal', () => {
    expect(readable(FOVEA, [])).toBe(1);
  });

  it('still names an on-plane anchor by its own surface from outside (the pupil, cut=y, front)', () => {
    const front = eyeViewOf(bodyFixedOf(cameraOf(defaultParamValues())), 2, 16 / 9, [0, 0]);
    const cutY = clipPlaneOf({ normal: [0, 1, 0], offsetMm: 0 }, EYE_CENTRE_MM);
    const pupil: EyeAnchor[] = [{ at: [0, 0, -4.15], normal: [0, 0, 1], behindCornea: true }];
    expect(readable(pupil, [], front, cutY)).toBe(1);
  });

  it('names a tube the plane cuts fully, on its cut face', () => {
    const muscle = boxMesh([-2, 10, -20], [2, 12, -16]);
    expect(readable([], meshSectionAnchors([muscle], CUT_X))).toBe(1);
  });
});

describe('ringSectionAnchors', () => {
  it('puts the crossings on the ring and the plane, facing the removed half', () => {
    const section = ringSectionAnchors(SCLERA, CUT_X);
    expect(section).toHaveLength(2);
    for (const { at, normal, onCut, behindCornea } of section) {
      expect(at[0]).toBeCloseTo(0, 9);
      expect(Math.abs(at[1])).toBeCloseTo(9.98, 9);
      expect(at[2]).toBeCloseTo(-6.55, 9);
      expect(normal).toEqual([1, 0, 0]);
      expect(onCut).toBe(true);
      expect(behindCornea).toBeUndefined();
    }
  });

  it('gives none for a plane that misses the ring, and none with no cut', () => {
    expect(ringSectionAnchors(SCLERA, [1, 0, 0, 11])).toEqual([]);
    expect(ringSectionAnchors(SCLERA, NO_CUT)).toEqual([]);
  });
});

describe('meshSectionAnchors', () => {
  it('gives one anchor per cut loop, inside the cut face', () => {
    const section = meshSectionAnchors(
      [boxMesh([-2, 10, -20], [2, 12, -16]), boxMesh([-3, -6, -30], [3, -4, -28])],
      CUT_X,
    );
    expect(section).toHaveLength(2);
    expect(section[0]!.at[0]).toBeCloseTo(0, 6);
    expect(section[0]!.at[1]).toBeCloseTo(11, 6);
    expect(section[0]!.at[2]).toBeCloseTo(-18, 6);
    expect(section[1]!.at[1]).toBeCloseTo(-5, 6);
    expect(section[0]!.normal).toEqual([1, 0, 0]);
  });

  it('keeps a loop whole across doubled vertices, as at a UV seam', () => {
    const welded = boxMesh([-2, 10, -20], [2, 12, -16]);
    // Every triangle on vertices of its own, each corner as many times as triangles use it.
    const split: EyeMeshPart = {
      positions: Float32Array.from(
        [...welded.indices].flatMap((i) => [...welded.positions.subarray(3 * i, 3 * i + 3)]),
      ),
      normals: new Float32Array(welded.indices.length * 3),
      indices: Uint32Array.from(welded.indices, (_, k) => k),
    };
    expect(meshSectionAnchors([split], CUT_X)).toEqual(meshSectionAnchors([welded], CUT_X));
  });

  it('gives none for a mesh wholly on one side, and none with no cut', () => {
    const kept = boxMesh([-6, 10, -20], [-2, 12, -16]);
    expect(meshSectionAnchors([kept], CUT_X)).toEqual([]);
    expect(meshSectionAnchors([kept], NO_CUT)).toEqual([]);
  });
});

describe('cutFaceTwinsOf', () => {
  it('twins an anchor exactly on the plane with a cut-face one, and no other', () => {
    expect(cutFaceTwinsOf([...FOVEA, ...SCLERA], CUT_X)).toEqual([
      { at: [0, 0, -23], normal: [1, 0, 0], onCut: true },
    ]);
    expect(cutFaceTwinsOf(FOVEA, NO_CUT)).toEqual([]);
  });
});
