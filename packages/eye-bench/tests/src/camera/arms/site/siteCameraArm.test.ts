/** The site arm's band and floors on the fovea row: exact hand-overs, hysteresis, no capture of a
 * camera outside the eye, and a turntable that cannot leave the vitreous. */
import { describe, expect, it } from 'vitest';
import type { InputStep } from '../../../../../../shared/src/@types/camera/input/InputStep';
import type { BodyFixedPose } from '../../../../../../../src/@types/camera/pose/BodyFixedPose';
import { DEFAULT_CAMERA_TUNING } from '../../../../../../../src/data/camera/cameraTuning';
import { bodyFixedEyeM } from '../../../../../../../src/utils/camera/surfaceFrame/bodyFixedEyeM';
import {
  RETINA_CENTRE_Z_MM,
  RETINA_SEMI_AXIS_EQ_MM,
  RETINA_SEMI_AXIS_Z_MM,
} from '../../../../../../../src/layers/eye/globe/data/retinaOct/eyeRetinaEllipsoid.constants';
import type { BenchSitePose } from '../../../../../@types/camera/BenchSitePose';
import { siteCameraArm } from '../../../../../src/camera/arms/site/siteCameraArm';
import { sitePivotOf } from '../../../../../src/camera/arms/site/utils/sitePivotOf';
import { sitePoseFromBodyArm } from '../../../../../src/camera/arms/site/utils/sitePoseFromBodyArm';
import { sitePoseToBodyArm } from '../../../../../src/camera/arms/site/utils/sitePoseToBodyArm';
import { steppedSitePose } from '../../../../../src/camera/arms/site/utils/steppedSitePose';
import { benchPoseOfBodyFixed } from '../../../../../src/camera/utils/benchPoseOfBodyFixed';
import { bodyFixedOfBenchPose } from '../../../../../src/camera/utils/bodyFixedOfBenchPose';
import { siteFrameOf } from '../../../../../src/camera/utils/siteFrameOf';
import { EYE_CENTRE_MM } from '../../../../../src/data/eyeBench.constants';

const FOVEA = siteFrameOf('fovea');
const DEG = Math.PI / 180;
const site = (headingDeg: number, elevationDeg: number, rangeMm: number): BenchSitePose => ({
  siteId: FOVEA.id,
  headingRad: headingDeg * DEG,
  elevationRad: elevationDeg * DEG,
  rangeM: rangeMm / 1000,
});
/** The camera in the eye frame (mm) and its basis: what the renderer draws. */
const viewOf = (arm: BodyFixedPose) => ({
  eyeMm: bodyFixedEyeM(arm).map((m, i) => m * 1000 + EYE_CENTRE_MM[i]!),
  basis: [...arm.basisLocal],
});
const expectSameView = (a: BodyFixedPose, b: BodyFixedPose, mm = 1e-9, basis = 1e-9) => {
  const [va, vb] = [viewOf(a), viewOf(b)];
  va.eyeMm.forEach((x, i) => expect(Math.abs(x - vb.eyeMm[i]!)).toBeLessThanOrEqual(mm));
  va.basis.forEach((x, i) => expect(Math.abs(x - vb.basis[i]!)).toBeLessThanOrEqual(basis));
};
const engages = (arm: BodyFixedPose) =>
  siteCameraArm.engage(arm, 'fovea', FOVEA, DEFAULT_CAMERA_TUNING);
/** The body orbit straight down the optical axis, `distMm` off the eye centre. */
const onAxis = (distMm: number) =>
  bodyFixedOfBenchPose({ yawDeg: 0, pitchDeg: 0, distMm, panMm: [0, 0, 0] });

describe('the site arm on the fovea', () => {
  // Heading 180° is where the turntable's roll (about the optical axis) and the orbit's (about +y)
  // agree: the plane below the axis, through the zenith every arrival and departure crosses.
  it('hands over exactly: the same eye, view and roll in the other arm, both ways', () => {
    for (const pose of [site(180, 60, 5), site(180, 30, 1), site(180, 75, 9), site(180, 89, 12)]) {
      const turntable = sitePoseToBodyArm(pose, FOVEA);
      const orbit = bodyFixedOfBenchPose(benchPoseOfBodyFixed(turntable));
      expectSameView(turntable, orbit, 1e-9, 1e-9);
      const back = sitePoseFromBodyArm(orbit, FOVEA);
      expectSameView(sitePoseToBodyArm(back, FOVEA), orbit, 1e-9, 1e-9);
    }
  });

  it('keeps the eye and the view elsewhere, where only the two arms’ rolls differ', () => {
    for (const pose of [site(90, 50, 6), site(0, 70, 4)]) {
      const turntable = sitePoseToBodyArm(pose, FOVEA);
      const orbit = bodyFixedOfBenchPose(benchPoseOfBodyFixed(turntable));
      const [a, b] = [viewOf(turntable), viewOf(orbit)];
      a.eyeMm.forEach((x, i) => expect(x).toBeCloseTo(b.eyeMm[i]!, 9));
      a.basis.slice(6).forEach((x, i) => expect(x).toBeCloseTo(b.basis[6 + i]!, 9));
      // …so the band never engages there: the refold would turn the picture.
      expect(engages(orbit)).toBe(false);
    }
  });

  it('engages inside the band only, and lets go past the ceiling: a hysteresis of 12 to 13 mm', () => {
    // On the axis the range to the pit is the distance plus the pit's 10.75 mm behind the centre.
    expect(engages(onAxis(1.75))).toBe(false); // 12.5 mm
    expect(engages(onAxis(0.75))).toBe(true); // 11.5 mm
    const release = (pose: BenchSitePose, focus = 'fovea') =>
      siteCameraArm.release(pose, focus, FOVEA, DEFAULT_CAMERA_TUNING);
    expect(release(site(180, 89.9, 12.5))).toBe(false);
    expect(release(site(180, 89.9, 13.5))).toBe(true);
    expect(release(site(180, 89.9, 5), 'eye')).toBe(true);
    expect(siteCameraArm.engage(onAxis(0.75), 'eye', FOVEA, DEFAULT_CAMERA_TUNING)).toBe(false);
  });

  it('never captures a camera close to the eye’s outside, nor one looking past the fovea', () => {
    const lookingAt = (eyeMm: readonly number[], targetMm: readonly number[]) => {
      const d = eyeMm.map((x, i) => x - targetMm[i]!);
      const distMm = Math.hypot(d[0]!, d[1]!, d[2]!);
      return bodyFixedOfBenchPose({
        yawDeg: Math.atan2(d[0]!, d[2]!) / DEG,
        pitchDeg: Math.asin(d[1]! / distMm) / DEG,
        distMm,
        panMm: targetMm.map((x, i) => x - EYE_CENTRE_MM[i]!) as [number, number, number],
      });
    };
    const pit = [0, 0, -23];
    expect(engages(lookingAt([0, 2, -30], pit))).toBe(false); // behind the globe, 7 mm off
    expect(engages(lookingAt([11, 0, -22], pit))).toBe(false); // beside it, outside the sclera
    expect(engages(lookingAt([0, 0, -12], [0, 0, -12.25]))).toBe(true); // in the vitreous
    expect(engages(lookingAt([0, 3, -15], [0, 0, -12.25]))).toBe(false); // looking past the pit
  });

  it('keeps the turntable inside the vitreous and behind the lens, whatever the gesture', () => {
    const inside = ([x, y, z]: readonly number[]) =>
      (x! / RETINA_SEMI_AXIS_EQ_MM) ** 2 +
        (y! / RETINA_SEMI_AXIS_EQ_MM) ** 2 +
        ((z! - RETINA_CENTRE_Z_MM) / RETINA_SEMI_AXIS_Z_MM) ** 2 <
        1 && z! < -9;
    const steps: InputStep[] = [
      { kind: 'zoom', factor: 2, duringGesture: false, cursorPx: null },
      { kind: 'drag', mode: 'orbit', startPx: [0, 0], endPx: [400, 0] },
      { kind: 'drag', mode: 'orbit', startPx: [0, 0], endPx: [0, -300] },
      { kind: 'drag', mode: 'pan', startPx: [0, 0], endPx: [700, -500] },
      { kind: 'zoom', factor: 0.5, duringGesture: false, cursorPx: null },
    ];
    let pose = site(180, 80, 3);
    for (let i = 0; i < 200; i++) {
      pose = steppedSitePose(pose, steps[i % steps.length]!, FOVEA, [1600, 900], 30 * DEG);
      expect(inside(viewOf(sitePoseToBodyArm(pose, FOVEA)).eyeMm), JSON.stringify(pose)).toBe(true);
    }
  });

  it('slides the pivot under a pan drag so the retina follows the pointer, up to its radius', () => {
    const pose = site(150, 70, 3);
    const pan = (endPx: [number, number], from: BenchSitePose = pose) =>
      steppedSitePose(
        from,
        { kind: 'drag', mode: 'pan', startPx: [0, 0], endPx },
        FOVEA,
        [1600, 900],
        30 * DEG,
      );
    const panned = pan([100, -50]);
    expect(panned).toMatchObject({ headingRad: pose.headingRad, rangeM: pose.rangeM });
    // A pixel spans range · fovY / height of ground: the pivot moves against the pointer.
    const mPerPx = (3e-3 * 30 * DEG) / 900;
    const b = sitePoseToBodyArm(pose, FOVEA).basisLocal;
    const p0 = sitePivotOf(FOVEA, pose.panM).pointRootM;
    const p1 = sitePivotOf(FOVEA, panned.panM).pointRootM;
    for (let i = 0; i < 3; i++) {
      const expected = (-b[i]! * 100 - b[3 + i]! * 50) * mPerPx;
      // The screen's up leans off the ground at 70°, so its share lands foreshortened.
      expect(Math.abs(p1[i]! - p0[i]! - expected)).toBeLessThan(0.4 * 50 * mPerPx);
    }
    expect(Math.hypot(...pan([1e5, 0]).panM!)).toBeCloseTo(FOVEA.panRadiusM!, 12);
  });
});
