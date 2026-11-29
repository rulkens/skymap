/** A label hides with its sub-layer, with the half of the eye the cut removes, and where the eye hides its anchor. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { EyeOpenings } from '../../../@types/pick/EyeOpenings';
import { retinaWallFrame } from '../../../../../src/layers/eye/globe/utils/retinaOct/retinaWallFrame';
import {
  OPTIC_DISC_PHI_DEG,
  OPTIC_DISC_PSI_DEG,
} from '../../../src/anatomy/data/anatomy.constants';
import { isPartShown } from '../../../src/anatomy/utils/isPartShown';
import { labelOpeningsOf } from '../../../src/anatomy/utils/labelOpeningsOf';

const DEG = Math.PI / 180;

const ALL = { muscles: true, retina: true } as never;
const NO_MUSCLES = { muscles: false, retina: true } as never;
const SIDE: Vec3 = [60, 0, -12.25];
const SHELL = Float32Array.from({ length: 90 }, (_, i) => (i < 18 ? Number.NaN : 11.8));
const NO_CUT = {
  shellRadiiMm: SHELL,
  pupilZMm: -4.4,
  pupilRadiusMm: 2,
  clipPlane: [0, 0, 0, 0] as const,
};
const RETINA_MINUS_X: Vec3 = [-11, 0, -12.25];

describe('isPartShown', () => {
  it('follows the sub-layer flag', () => {
    expect(isPartShown(ALL, 'muscles', { at: [30, 0, -12] }, SIDE, NO_CUT)).toBe(true);
    expect(isPartShown(NO_MUSCLES, 'muscles', { at: [30, 0, -12] }, SIDE, NO_CUT)).toBe(false);
  });

  it('hides an anchor the globe hides from the camera, and shows it through the cut', () => {
    expect(isPartShown(ALL, 'retina', { at: RETINA_MINUS_X }, SIDE, NO_CUT)).toBe(false);
    const cutAwayPlusX = { ...NO_CUT, clipPlane: [1, 0, 0, 0] as const };
    expect(isPartShown(ALL, 'retina', { at: RETINA_MINUS_X }, SIDE, cutAwayPlusX)).toBe(true);
  });

  it('hides an anchor in the removed half (dot > offset) and keeps the other', () => {
    const cut = { ...NO_CUT, clipPlane: [-1, 0, 0, 5] as const };
    expect(isPartShown(ALL, 'retina', { at: [-4, 0, -12.25] }, [0, 0, -14], cut)).toBe(true);
    expect(isPartShown(ALL, 'retina', { at: [-6, 0, -12.25] }, [0, 0, -14], cut)).toBe(false);
  });

  it('keeps a cut-face anchor that rounding put a hair into the removed half', () => {
    const cut = { ...NO_CUT, clipPlane: [-1, 0, 0, 5] as const };
    const onFace = { at: [-5 - 1e-12, 0, -12.25] as Vec3, onCut: true as const };
    expect(isPartShown(ALL, 'retina', onFace, [0, 0, -14], cut)).toBe(true);
    expect(isPartShown(ALL, 'retina', { at: onFace.at }, [0, 0, -14], cut)).toBe(false);
  });
});

describe('isPartShown with the label openings', () => {
  const margin = { centreRadiusMm: 2.25, centreZMm: -4.4, tubeRadiusMm: 0.25 };
  const FOVEA: Vec3 = [0, 0, -23];
  const DISC = retinaWallFrame(OPTIC_DISC_PSI_DEG * DEG, OPTIC_DISC_PHI_DEG * DEG).pointMm;
  const FRONT: Vec3 = [0, 0, 60];
  const shown = (
    at: Vec3,
    camera: Vec3,
    clipPlane: EyeOpenings['clipPlane'] = NO_CUT.clipPlane,
  ): boolean =>
    isPartShown(
      ALL,
      'retina',
      { at },
      camera,
      labelOpeningsOf(margin, 2, clipPlane, camera, SHELL),
    );

  it('names nothing seen only through the pupil from outside the globe', () => {
    expect(shown(FOVEA, FRONT)).toBe(false);
    expect(shown(DISC, FRONT)).toBe(false);
  });

  it('names the fovea and the disc through a cut that removes the camera side, and from inside', () => {
    const frontCut = [0, 0, 1, -10] as const;
    expect(shown(FOVEA, FRONT, frontCut)).toBe(true);
    expect(shown(DISC, FRONT, frontCut)).toBe(true);
    expect(shown(FOVEA, [0, 0, -20])).toBe(true);
    expect(shown(DISC, [0, 0, -20])).toBe(true);
  });
});
