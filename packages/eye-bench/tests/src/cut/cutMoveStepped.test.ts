/** The shown cut eases to the Cut rows' plane: a swing keeps one side removed throughout, on and
 * off sweep through the globe, a change mid-move starts where the plane is, a drag follows. */
import { describe, expect, it } from 'vitest';
import type { Vec3 } from '../../../../shared/src/@types/math/Vec3';
import type { CutMove } from '../../../@types/cut/CutMove';
import type { CutPose } from '../../../@types/cut/CutPose';
import { CUT_MOVE_MAX_MS } from '../../../src/cut/data/cutMove.constants';
import { clipPlaneOf } from '../../../src/cut/utils/clipPlaneOf';
import { cutMoveStepped } from '../../../src/cut/utils/cutMoveStepped';
import { settledCutMove } from '../../../src/cut/utils/settledCutMove';
import { shownCutPose } from '../../../src/cut/utils/shownCutPose';
import { BENCH_CUT_REACH_MM, EYE_CENTRE_MM } from '../../../src/data/eyeBench.constants';
import { cutPoseOf } from '../../../src/params/utils/cutPoseOf';
import { defaultParamValues } from '../../../src/params/utils/defaultParamValues';
import { BENCH_SCENES } from '../../../src/scene/data/benchScenes.constant';

const X: CutPose = { normal: [1, 0, 0], offsetMm: 0 };
const Y: CutPose = { normal: [0, 1, 0], offsetMm: 0 };
const FRAME_MS = 16;

/** Steps `frames` frames toward `target`, collecting the shown pose after each. */
function run(move: CutMove, target: CutPose | null, frames: number) {
  const shown: (CutPose | null)[] = [];
  let m = move;
  for (let i = 0; i < frames; i++) {
    m = cutMoveStepped(m, target, FRAME_MS, true);
    shown.push(shownCutPose(m));
  }
  return { move: m, shown };
}

const removes = (pose: CutPose, p: Vec3): boolean =>
  pose.normal[0] * p[0] + pose.normal[1] * p[1] + pose.normal[2] * p[2] > pose.offsetMm;

describe('cutMoveStepped', () => {
  it('keeps the plane where the link put it on the first frame', () => {
    expect(shownCutPose(cutMoveStepped(settledCutMove(X), X, 0, true))).toEqual(X);
    expect(shownCutPose(cutMoveStepped(settledCutMove(null), null, 0, true))).toBeNull();
  });

  it('swings X to Y along the shorter arc, the normal unit, ending exactly on Y', () => {
    const { move, shown } = run(settledCutMove(X), Y, 40);
    const mid = shown[Math.floor(CUT_MOVE_MAX_MS / FRAME_MS / 2)]!;
    expect(mid.normal[0]).toBeGreaterThan(0.5);
    expect(mid.normal[1]).toBeGreaterThan(0.5);
    for (const pose of shown) expect(Math.hypot(...pose!.normal)).toBeCloseTo(1, 12);
    expect(shownCutPose(move)).toEqual(Y);
    expect(move.elapsedMs).toBeGreaterThanOrEqual(move.durationMs);
  });

  it('keeps removed what both ends remove and kept what both ends keep, all through the swing', () => {
    const { shown } = run(settledCutMove(X), Y, 40);
    for (const pose of shown) {
      expect(removes(pose!, [5, 5, 0])).toBe(true);
      expect(removes(pose!, [-5, -5, 0])).toBe(false);
    }
  });

  it('turns a flip about a fixed axis, the plane through the eye mid-way', () => {
    const flipped: CutPose = { normal: [-1, 0, 0], offsetMm: -3 };
    const { shown } = run(settledCutMove({ normal: [1, 0, 0], offsetMm: 3 }), flipped, 40);
    const mid = shown[Math.floor(CUT_MOVE_MAX_MS / FRAME_MS / 2)]!;
    expect(Math.abs(mid.normal[0])).toBeLessThan(0.2);
    expect(Math.abs(mid.offsetMm)).toBeLessThan(0.6);
    expect(shown.at(-1)).toEqual(flipped);
  });

  it('sweeps on in from outside the globe along the target normal, and off back out', () => {
    const on = run(settledCutMove(null), X, 40);
    expect(on.shown[0]!.normal).toEqual(X.normal);
    expect(on.shown[0]!.offsetMm).toBeGreaterThan(BENCH_CUT_REACH_MM - 0.1);
    const offsets = on.shown.map((pose) => pose!.offsetMm);
    expect(offsets).toEqual([...offsets].sort((a, b) => b - a));
    expect(on.shown.at(-1)).toEqual(X);

    const off = run(on.move, null, 40);
    expect(off.shown[0]!.normal).toEqual(X.normal);
    const lastShown = off.shown.filter((pose) => pose !== null).at(-1)!;
    expect(lastShown.offsetMm).toBeGreaterThan(BENCH_CUT_REACH_MM - 0.1);
    expect(off.shown.at(-1)).toBeNull();
    expect(clipPlaneOf(shownCutPose(off.move), EYE_CENTRE_MM)).toEqual([0, 0, 0, 0]);
  });

  it('starts a change mid-move from the plane as shown, with no jump', () => {
    const half = run(settledCutMove(X), Y, 15);
    const before = half.shown.at(-1)!;
    const Z: CutPose = { normal: [0, 0, 1], offsetMm: 0 };
    const after = shownCutPose(cutMoveStepped(half.move, Z, FRAME_MS, true))!;
    const step = Math.hypot(...before.normal.map((c, i) => c - after.normal[i]!));
    expect(step).toBeLessThan(0.1);
    expect(shownCutPose(run(half.move, Z, 40).move)).toEqual(Z);
  });

  it('follows a dragged position from its first step', () => {
    let move = settledCutMove(X);
    for (let i = 1; i <= 30; i++) {
      const target = { normal: X.normal, offsetMm: i * 0.4 };
      move = cutMoveStepped(move, target, FRAME_MS, true);
      expect(shownCutPose(move)).toEqual(target);
    }
  });

  it('eases a jump of the position, then follows a drag that goes on from it', () => {
    let move = cutMoveStepped(
      settledCutMove(X),
      { normal: X.normal, offsetMm: 10 },
      FRAME_MS,
      true,
    );
    expect(shownCutPose(move)!.offsetMm).toBeLessThan(1);
    for (let i = 1; i <= 40; i++) {
      move = cutMoveStepped(move, { normal: X.normal, offsetMm: 10 - i * 0.1 }, FRAME_MS, true);
    }
    expect(shownCutPose(move)).toEqual({ normal: X.normal, offsetMm: 6 });
  });

  it('jumps when motion is reduced', () => {
    expect(shownCutPose(cutMoveStepped(settledCutMove(X), Y, FRAME_MS, false))).toEqual(Y);
    expect(shownCutPose(cutMoveStepped(settledCutMove(X), null, FRAME_MS, false))).toBeNull();
  });
});

describe('clipPlaneOf(cutPoseOf)', () => {
  it('counts the position from the eye centre and removes the half before it when flipped', () => {
    const values = { ...defaultParamValues(), cutAxis: 'z', cutMm: 2, cutFlip: true };
    expect(clipPlaneOf(cutPoseOf(values), EYE_CENTRE_MM)).toEqual([0, 0, -1, 10.25]);
    expect(clipPlaneOf(cutPoseOf({ ...values, cutAxis: 'off' }), EYE_CENTRE_MM)).toEqual([
      0, 0, 0, 0,
    ]);
  });

  it('counts the cell scene’s position from its nucleus, at the origin', () => {
    const values = { ...defaultParamValues(), cutAxis: 'z', cutMm: 2, cutFlip: true };
    expect(clipPlaneOf(cutPoseOf(values), BENCH_SCENES.cell.centre)).toEqual([0, 0, -1, -2]);
  });
});
