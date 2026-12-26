import { describe, it, expect } from 'vitest';
import { buildConstellationInstances } from '../../../../../src/layers/constellations/figures/utils/buildConstellationInstances';
import { SCALE_UNITS } from '../../../../../src/data/scaleUnits';
import type { ConstellationsArtifact } from '../../../../../src/layers/constellations/figures/@types/ConstellationsArtifact';

/**
 * The builder fills one column per `ConstellationSegment` field (`constellations/io.wesl`): this
 * pins which segment lands in which row, and the parsec→Mpc scale it applies (the shader
 * receives world Mpc).
 */
describe('buildConstellationInstances', () => {
  const artifact: ConstellationsArtifact = {
    version: 1,
    constellations: [
      {
        name: 'Alpha',
        labelAnchorPc: [0, 0, 0],
        segments: [
          { aPc: [1, 2, 3], aAppMag: 0.5, bPc: [4, 5, 6], bAppMag: 1.5 },
          { aPc: [7, 8, 9], aAppMag: 2.5, bPc: [10, 11, 12], bAppMag: 3.5 },
        ],
      },
      {
        name: 'Beta',
        labelAnchorPc: [0, 0, 0],
        segments: [{ aPc: [-1, -2, -3], aAppMag: 4.5, bPc: [-4, -5, -6], bAppMag: 5.5 }],
      },
    ],
  };

  it('emits one row per segment across all figures', () => {
    const { aWorld, aAppMag, bWorld, bAppMag, segmentCount } =
      buildConstellationInstances(artifact);
    expect(segmentCount).toBe(3);
    expect(aWorld.length).toBe(9);
    expect(bWorld.length).toBe(9);
    expect(aAppMag.length).toBe(3);
    expect(bAppMag.length).toBe(3);
  });

  it('writes each endpoint into its column row, scaling parsecs to Mpc', () => {
    const { aWorld, aAppMag, bWorld, bAppMag } = buildConstellationInstances(artifact);
    const s = SCALE_UNITS.PC_TO_MPC;
    // f32-exact comparison: the columns are Float32Arrays, so the stored value is Math.fround
    // of the double product.
    expect(Array.from(aWorld.subarray(0, 3))).toEqual([1, 2, 3].map((v) => Math.fround(v * s)));
    expect(Array.from(bWorld.subarray(0, 3))).toEqual([4, 5, 6].map((v) => Math.fround(v * s)));
    expect([aAppMag[0], bAppMag[0]]).toEqual([0.5, 1.5]); // unscaled
    // The second figure's only segment is row 2.
    expect(aWorld[6]).toBe(Math.fround(-1 * s));
    expect([aAppMag[2], bAppMag[2]]).toEqual([4.5, 5.5]);
  });

  it('yields empty columns for an artifact with no segments', () => {
    const { aWorld, segmentCount } = buildConstellationInstances({
      version: 1,
      constellations: [],
    });
    expect(segmentCount).toBe(0);
    expect(aWorld.length).toBe(0);
  });
});
