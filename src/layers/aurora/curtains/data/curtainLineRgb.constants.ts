import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { emissionLineRgb } from '../utils/emissionLineRgb';
import { unitPeak } from '../utils/unitPeak';
import {
  FRINGE_BLUE_LINE_NM,
  FRINGE_RED_LINE_NM,
  FRINGE_RED_SHARE,
  GREEN_LINE_NM,
  RED_LINE_NM,
} from './curtainEmission.constants';

const FRINGE_BLUE = unitPeak(emissionLineRgb(FRINGE_BLUE_LINE_NM));
const FRINGE_RED = unitPeak(emissionLineRgb(FRINGE_RED_LINE_NM));

/** The three lights of a curtain as linear sRGB, each with peak 1. */
export const GREEN_LINE_RGB = unitPeak(emissionLineRgb(GREEN_LINE_NM));
export const RED_LINE_RGB = unitPeak(emissionLineRgb(RED_LINE_NM));
export const FRINGE_RGB: Vec3 = [
  FRINGE_BLUE[0] * (1 - FRINGE_RED_SHARE) + FRINGE_RED[0] * FRINGE_RED_SHARE,
  FRINGE_BLUE[1] * (1 - FRINGE_RED_SHARE) + FRINGE_RED[1] * FRINGE_RED_SHARE,
  FRINGE_BLUE[2] * (1 - FRINGE_RED_SHARE) + FRINGE_RED[2] * FRINGE_RED_SHARE,
];
