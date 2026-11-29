/** A cell label hides with its part's toggle, in the half the cut removes, while too small on screen,
 * and behind a drawn opaque part, but not behind its own surface or a part toggled off. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { CellAnchor } from '../../../@types/anatomy/CellAnchor';
import type { CellSightFrame } from '../../../@types/anatomy/CellSightFrame';
import { isCellAnchorShown } from '../../../src/anatomy/utils/isCellAnchorShown';
import { buildTriangleBvh } from '../../../src/utils/mesh/buildTriangleBvh';

/** An axis-aligned box's 12 triangles. */
const box = (lo: Vec3, hi: Vec3) => {
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((k) => [
    k & 1 ? hi[0] : lo[0],
    k & 2 ? hi[1] : lo[1],
    k & 4 ? hi[2] : lo[2],
  ]);
  const faces = [
    [0, 1, 3, 0, 3, 2],
    [4, 6, 7, 4, 7, 5],
    [0, 4, 5, 0, 5, 1],
    [2, 3, 7, 2, 7, 6],
    [0, 2, 6, 0, 6, 4],
    [1, 5, 7, 1, 7, 3],
  ].flat();
  return buildTriangleBvh(Float32Array.from(corners.flat()), Uint32Array.from(faces));
};

// A wall between the camera (z = 20) and the anchor (z = 0), and a blob round the anchor itself.
const WALL = { partId: 'wall', bvh: box([-5, -5, 9], [5, 5, 10]) };
const BLOB = { partId: 'blob', bvh: box([-1, -1, -1], [1, 1, 1]) };
const ANCHOR: CellAnchor = {
  at: [0, 0, 0],
  normal: [0, 0, 0],
  anySide: true,
  partId: 'blob',
  radiusUm: 1,
  gapUm: 1.5,
};
const FRAME: CellSightFrame = {
  parts: { blob: true, wall: false },
  cut: [0, 0, 0, 0],
  cameraUm: [0, 0, 20],
  minRadiusPerUm: 0.01,
  occluders: [BLOB, WALL],
};

describe('isCellAnchorShown', () => {
  it('shows a blob centre, its own surface inside the gap', () => {
    expect(isCellAnchorShown(ANCHOR, FRAME)).toBe(true);
  });

  it('hides it while its part is off, or cut away', () => {
    expect(isCellAnchorShown(ANCHOR, { ...FRAME, parts: { blob: false } })).toBe(false);
    expect(isCellAnchorShown(ANCHOR, { ...FRAME, cut: [0, 0, 1, -0.5] })).toBe(false);
  });

  it('hides it once its sphere is smaller on screen than the size rule', () => {
    expect(isCellAnchorShown(ANCHOR, { ...FRAME, minRadiusPerUm: 0.06 })).toBe(false);
  });

  it('hides it behind a drawn opaque part, whose own gap does not apply', () => {
    const wallOn = { ...FRAME, parts: { blob: true, wall: true } };
    expect(isCellAnchorShown(ANCHOR, wallOn)).toBe(false);
    // The wall within the anchor's own gap still hides it: the gap is for its own part only.
    const near = {
      ...wallOn,
      occluders: [{ partId: 'wall', bvh: box([-5, -5, 1.1], [5, 5, 1.2]) }],
    };
    expect(isCellAnchorShown(ANCHOR, near)).toBe(false);
  });

  it('shows it through the half of a wall the cut removes', () => {
    const cutWall = { ...FRAME, parts: { blob: true, wall: true }, cut: [0, 0, 1, 5] as const };
    expect(isCellAnchorShown(ANCHOR, cutWall)).toBe(true);
  });
});
