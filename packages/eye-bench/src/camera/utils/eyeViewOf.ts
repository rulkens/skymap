import type { Vec2 } from '../../../../shared/src/@types/math/Vec2';
import type { BodyFixedPose } from '../../../../../src/@types/camera/pose/BodyFixedPose';
import type { EyeView } from '../../../../../src/layers/eye/globe/@types/EyeView';
import { BENCH_SCENES } from '../../scene/data/benchScenes.constant';
import { benchViewOf } from './benchViewOf';

/** The camera of a body pose in the eye frame the renderer draws in (mm, cornea apex at 0). */
export function eyeViewOf(
  arm: BodyFixedPose,
  pupilRadiusMm: number,
  aspect: number,
  shiftNdc: Readonly<Vec2>,
  nearCapMm = Infinity,
): EyeView {
  return { ...benchViewOf(arm, aspect, shiftNdc, BENCH_SCENES.eye, nearCapMm), pupilRadiusMm };
}
