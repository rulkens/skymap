import { describe, expect, it } from 'vitest';
import { mat4d } from 'wgpu-matrix';

import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import { auroraFrameOf } from '../../../../../src/layers/aurora/curtains/present/auroraFrameOf';

const KM = SCALE_UNITS.KM_TO_MPC;

describe('auroraFrameOf', () => {
  // Earth away from the origin and turned a quarter about +z (local x is world +y); the eye
  // 10 000 km out along world +y, looking back at its centre: along body-fixed -x.
  const earthMpc: Vec3 = [4e-12, -2e-12, 1e-12];
  const eyeMpc: Vec3 = [earthMpc[0], earthMpc[1] + 10_000 * KM, earthMpc[2]];
  const vp = mat4d.multiply(
    mat4d.perspectiveReverseZ(1, 1.5, 100 * KM, Infinity),
    mat4d.lookAt(eyeMpc, earthMpc, [0, 0, 1]),
  ) as Float64Array;
  const frame = auroraFrameOf({
    vp,
    eyeMpc,
    earth: { positionMpc: earthMpc, orientation: [0, 1, 0, -1, 0, 0, 0, 0, 1] },
    simSeconds: 0,
    opacity: 1,
    depth: null,
    debugView: 'final',
    sheet: { strandGain: 6, brightness: 1 },
  });
  const rayAt = (u: number, v: number): number[] => {
    const ray = [0, 1, 2].map(
      (axis) =>
        frame.rayBase[axis]! + u * frame.rayAcrossU[axis]! + v * frame.rayAcrossV[axis]!,
    );
    const length = Math.hypot(...ray);
    return ray.map((value) => value / length);
  };

  it('puts the eye in km in Earth’s own axes', () => {
    expect(frame.camPosKm[0]).toBeCloseTo(10_000, 3);
    expect(frame.camPosKm[1]).toBeCloseTo(0, 3);
    expect(frame.camPosKm[2]).toBeCloseTo(0, 3);
  });

  it('sends the centre ray from the eye to Earth’s centre', () => {
    const ray = rayAt(0.5, 0.5);
    const hit = [0, 1, 2].map((axis) => frame.camPosKm[axis]! + 10_000 * ray[axis]!);
    for (const value of hit) expect(value).toBeCloseTo(0, 2);
  });

  it('runs u to the right and v downward', () => {
    // Looking along body -x with +z up, the right hand points to body +y.
    expect(rayAt(1, 0.5)[1]!).toBeGreaterThan(0.1);
    expect(rayAt(0.5, 1)[2]!).toBeLessThan(-0.1);
  });
});
