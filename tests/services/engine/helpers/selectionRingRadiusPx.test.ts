import { describe, it, expect } from 'vitest';
import { selectionRingRadiusPx } from '../../../../src/services/engine/helpers/selectionRingRadiusPx';
import { SCALE_UNITS } from '../../../../src/data/scaleUnits';

// The halo px math: `max(pointSizePx · 6, scale × apparentRadiusPx)`. These cases pin the two
// regimes, the scale and the distance guard.
describe('selectionRingRadiusPx', () => {
  it('holds at the fixed-px floor when the sphere is sub-pixel far away', () => {
    // A Sun-radius (~2.06e-16 Mpc) star at 1 Mpc: apparentRadiusPx ≈ 0, so the
    // floor pointSizePx(4) · 6 = 24 wins.
    const radiusMpc = 2.06e-16;
    expect(selectionRingRadiusPx(radiusMpc, 1, 720, 4, 1.5).ringRadiusPx).toBeCloseTo(24, 6);
  });

  it('tracks 1.5× the apparent radius once the sphere resolves past the floor', () => {
    // Choose radius/dist so apparentRadiusPx = 100 px:
    // (radiusMpc / camDist) * pxPerRad = 100 → radiusMpc/camDist = 100/720.
    const camDist = 0.72;
    const radiusMpc = (100 / 720) * camDist;
    // apparentRadiusPx = 100; 1.5 × 100 = 150 > floor (24).
    expect(selectionRingRadiusPx(radiusMpc, camDist, 720, 4, 1.5).ringRadiusPx).toBeCloseTo(150, 4);
  });

  it('grows as the camera approaches while both distances resolve past the floor', () => {
    const radiusMpc = 0.01;
    const floor = 4 * 6;
    // far: apparent = (0.01/0.1)*720 = 72; 1.5× = 108.
    const far = selectionRingRadiusPx(radiusMpc, 0.1, 720, 4, 1.5).ringRadiusPx;
    // near: apparent = (0.01/0.05)*720 = 144; 1.5× = 216.
    const near = selectionRingRadiusPx(radiusMpc, 0.05, 720, 4, 1.5).ringRadiusPx;
    expect(far).toBeCloseTo(108, 4);
    expect(near).toBeCloseTo(216, 4);
    expect(near).toBeGreaterThan(far);
    expect(far).toBeGreaterThanOrEqual(floor);
  });

  it('wraps a real NEAR0 body (Earth from low orbit) instead of freezing at the floor', () => {
    // The regression whose absence let the bug ship: at REAL NEAR0 scale every
    // camera distance sits far below a 0.001-Mpc floor, so a
    // Mpc-scale clamp on `camDistMpc` replaced the true distance and pinned the
    // ring at the far floor forever. Hand-computed at Earth scale:
    //
    //   radiusMpc = 6371 km × KM_TO_MPC (≈ 3.2408e-20) ≈ 2.0647e-16 Mpc
    //   camDist   ≈ 7.4e-16 Mpc            (Earth from ~23,000 km altitude)
    //   apparent  = (2.0647e-16 / 7.4e-16) × 1078 ≈ 0.27901 × 1078 ≈ 300.78 px
    //   ring      = max(farFloor 2.5×6=15, 1.5 × 300.78) ≈ 451.16 px
    //
    // Under the old `max(camDistMpc, 0.001)` clamp this returned the 15 px floor
    // (apparent collapsed to ~2e-10 px) — a fixed dot that never grew with the
    // body. The 1e-18 divide-by-zero epsilon lets the true distance through.
    const radiusMpc = 6371 * SCALE_UNITS.KM_TO_MPC; // ≈ 2.0647e-16 Mpc
    const camDist = 7.4e-16;
    expect(selectionRingRadiusPx(radiusMpc, camDist, 1078, 2.5, 1.5).ringRadiusPx).toBeCloseTo(
      451.16,
      1,
    );
  });

  it('tracks the sphere at metre range instead of the old 31 km distance floor', () => {
    // Regression for the 1e-18 Mpc divide-by-zero epsilon, which the header
    // comment claimed was "≈ 3 cm" but is actually ≈ 31 km: a mesh body (the
    // whale, 6.8 m radius) viewed from 20 m away had its camera distance
    // floored up to 31 km, freezing the ring at the far floor instead of
    // wrapping the body. The real floor (`MIN_DISTANCE_MPC`, ≈ 3 cm) is far
    // below 20 m, so the true apparent radius passes through untouched.
    const radiusMpc = 6.8 * SCALE_UNITS.M_TO_MPC;
    const camDist = 20 * SCALE_UNITS.M_TO_MPC;
    const apparentRadiusPx = (radiusMpc / camDist) * 720; // = 244.8
    expect(selectionRingRadiusPx(radiusMpc, camDist, 720, 4, 1.5).ringRadiusPx).toBeCloseTo(
      1.5 * apparentRadiusPx,
      6,
    );
  });
});
