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
import { EYE_FROM_CELL } from '../../../../../../../src/layers/retinalCells/chain/data/eyeFromCell.constant';
import { siteCameraArm } from '../../../../../src/camera/arms/site/siteCameraArm';
import { clampedSitePose } from '../../../../../src/camera/arms/site/utils/clampedSitePose';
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
const engages = (arm: BodyFixedPose) => siteCameraArm.engage(arm, FOVEA, DEFAULT_CAMERA_TUNING);
/** The nucleus the fovea's turntable pivots on, in the eye frame (mm). */
const NUCLEUS_MM = FOVEA.pointRootM.map((m, i) => m * 1000 + EYE_CENTRE_MM[i]!);
/** The body orbit straight down the way in (parallel to the optical axis, through the nucleus),
 * `distMm` off the eye centre's level. */
const onWayIn = (distMm: number, rollDeg = 0) =>
  bodyFixedOfBenchPose({
    yawDeg: 0,
    pitchDeg: 0,
    rollDeg,
    distMm,
    panMm: [NUCLEUS_MM[0]!, NUCLEUS_MM[1]!, 0],
  });

describe('the site arm on the fovea', () => {
  it('hands over exactly from any turntable pose: the same eye, view and roll, both ways', () => {
    const poses = [site(180, 60, 5), site(90, 50, 6), site(0, 70, 4), site(-140, 30, 1)];
    for (const pose of [
      ...poses,
      { ...site(35, 55, 3), panM: [1e-3, -2e-3, 1e-3] as [number, number, number] },
    ]) {
      const turntable = sitePoseToBodyArm(pose, FOVEA);
      const orbit = bodyFixedOfBenchPose(benchPoseOfBodyFixed(turntable));
      expectSameView(turntable, orbit, 1e-9, 1e-9);
      if (pose.panM !== undefined) continue;
      expect(engages(orbit)).toBe(true);
      expectSameView(sitePoseToBodyArm(sitePoseFromBodyArm(orbit, FOVEA), FOVEA), orbit);
    }
  });

  it('takes the roll of a camera straight above as its heading, and gives it back', () => {
    for (const rollDeg of [0, 70, -160]) {
      const above = onWayIn(0.75, rollDeg);
      expectSameView(sitePoseToBodyArm(sitePoseFromBodyArm(above, FOVEA), FOVEA), above);
    }
  });

  it('does not engage a camera the turntable would have to roll', () => {
    const rolled = benchPoseOfBodyFixed(sitePoseToBodyArm(site(90, 50, 6), FOVEA));
    expect(engages(bodyFixedOfBenchPose({ ...rolled, rollDeg: rolled.rollDeg + 20 }))).toBe(false);
  });

  it('engages inside the band only, and lets go past the ceiling: a hysteresis of 12 to 13 mm', () => {
    // On the way in the range to the nucleus is the distance plus its 10.84 mm behind the centre.
    expect(engages(onWayIn(1.75))).toBe(false); // 12.6 mm
    expect(engages(onWayIn(0.75))).toBe(true); // 11.6 mm
    const release = (pose: BenchSitePose) =>
      siteCameraArm.release(pose, FOVEA, DEFAULT_CAMERA_TUNING);
    expect(release(site(180, 90, 12.5))).toBe(false);
    expect(release(site(180, 90, 13.5))).toBe(true);
  });

  it('never captures a camera close to the eye’s outside, nor one looking past the fovea', () => {
    const lookingAt = (eyeMm: readonly number[], targetMm: readonly number[]) => {
      const d = eyeMm.map((x, i) => x - targetMm[i]!);
      const distMm = Math.hypot(d[0]!, d[1]!, d[2]!);
      return bodyFixedOfBenchPose({
        yawDeg: Math.atan2(d[0]!, d[2]!) / DEG,
        pitchDeg: Math.asin(d[1]! / distMm) / DEG,
        rollDeg: 0,
        distMm,
        panMm: targetMm.map((x, i) => x - EYE_CENTRE_MM[i]!) as [number, number, number],
      });
    };
    const [x, y] = [NUCLEUS_MM[0]!, NUCLEUS_MM[1]!];
    expect(engages(lookingAt([x, y + 2, -30], NUCLEUS_MM))).toBe(false); // behind the globe
    expect(engages(lookingAt([11, 0, -22], NUCLEUS_MM))).toBe(false); // beside it, outside the sclera
    expect(engages(lookingAt([x, y, -12], [x, y, -12.25]))).toBe(true); // in the vitreous
    expect(engages(lookingAt([x, y + 3, -15], [x, y, -12.25]))).toBe(false); // looking past it
    // Down the optical axis at the pit, 0.5 mm aside: the turntable would turn it 2.6° to the nucleus.
    expect(engages(lookingAt([0, 0, -12], [0, 0, -12.25]))).toBe(false);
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

  it('never takes the camera under the retina round the nucleus, at any range, heading or pan', () => {
    // The smooth wall bounds the retina's inner surface (the pit and its slopes lie behind it, the
    // rim at it), and over the nucleus that surface is 67 µm up the cell's +y, tilted 10°.
    const inner = [EYE_FROM_CELL[0][1], EYE_FROM_CELL[1][1], EYE_FROM_CELL[2][1]];
    const n = inner.map((v) => v / Math.hypot(...inner));
    const clearMm = ([x, y, z]: number[]) => {
      const zc = z! - RETINA_CENTRE_Z_MM;
      const F =
        (x! ** 2 + y! ** 2) / RETINA_SEMI_AXIS_EQ_MM ** 2 + (zc / RETINA_SEMI_AXIS_Z_MM) ** 2;
      return Math.hypot(x!, y!, zc) * (1 / Math.sqrt(F) - 1);
    };
    for (const rangeMm of [0.45, 0.6, 1, 2, 4, 8, 12])
      for (let headingDeg = -180; headingDeg < 180; headingDeg += 15)
        for (const panM of [
          undefined,
          [3e-3, 0, 0],
          [-3e-3, 0, 0],
          [0, 3e-3, 0],
          [2e-3, -2e-3, 1e-3],
          // The pivot at the cone's tip: the camera still never leaves the globe.
          [0, 0, -FOVEA.outerEdgeDepthM!],
          [1e-3, -1e-3, -FOVEA.outerEdgeDepthM!],
        ] as ([number, number] | undefined)[]) {
          const low = clampedSitePose({ ...site(headingDeg, -90, rangeMm), panM }, FOVEA);
          const eyeMm = viewOf(sitePoseToBodyArm(low, FOVEA)).eyeMm;
          expect(clearMm(eyeMm), JSON.stringify(low)).toBeGreaterThanOrEqual(0);
          // That plane holds on the foveal slope the nucleus sits on, not past the rim.
          if (panM !== undefined || rangeMm > 0.6) continue;
          const up = eyeMm.reduce((sum, mm, i) => sum + (mm - NUCLEUS_MM[i]!) * n[i]!, 0);
          expect(up - 0.067, JSON.stringify(low)).toBeGreaterThan(0);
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
    const panned = pan([100, 50]);
    expect(panned).toMatchObject({ headingRad: pose.headingRad, rangeM: pose.rangeM });
    // A pixel spans range · fovY / height of ground: the pivot moves against the pointer.
    const mPerPx = (3e-3 * 30 * DEG) / 900;
    const b = sitePoseToBodyArm(pose, FOVEA).basisLocal;
    const p0 = sitePivotOf(FOVEA, pose.panM).pointRootM;
    const p1 = sitePivotOf(FOVEA, panned.panM).pointRootM;
    for (let i = 0; i < 3; i++) {
      const expected = (-b[i]! * 100 + b[3 + i]! * 50) * mPerPx;
      // The pivot follows the screen plane in full, the vertical share too, at any elevation.
      expect(Math.abs(p1[i]! - p0[i]! - expected)).toBeLessThan(0.05 * 50 * mPerPx);
    }
    expect(Math.hypot(...pan([1e5, 0]).panM!)).toBeCloseTo(FOVEA.panRadiusM!, 12);
    expect(Math.hypot(...pan([0, 1e5]).panM!)).toBeCloseTo(FOVEA.panRadiusM!, 12);
    // Dragged down it sinks to the retina's outer edge, the cone's tip, and no deeper.
    expect(pan([0, -400], site(150, 10, 3)).panM![2]).toBeCloseTo(-FOVEA.outerEdgeDepthM!, 12);
  });

  it('pans a low view straight along the camera up: a vertical drag is no strafe over the ground', () => {
    const low = site(150, 10, 3);
    const panned = steppedSitePose(
      low,
      { kind: 'drag', mode: 'pan', startPx: [0, 0], endPx: [0, 40] },
      FOVEA,
      [1600, 900],
      30 * DEG,
    );
    const mPerPx = (3e-3 * 30 * DEG) / 900;
    const up = sitePoseToBodyArm(low, FOVEA).basisLocal.slice(3, 6);
    const p0 = sitePivotOf(FOVEA, low.panM).pointRootM;
    const p1 = sitePivotOf(FOVEA, panned.panM).pointRootM;
    for (let i = 0; i < 3; i++) {
      expect(Math.abs(p1[i]! - p0[i]! - up[i]! * 40 * mPerPx)).toBeLessThan(0.02 * 40 * mPerPx);
    }
  });
});
