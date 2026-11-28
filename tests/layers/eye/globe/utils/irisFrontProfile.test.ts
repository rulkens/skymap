import { describe, expect, it } from 'vitest';
import { irisFrontProfile } from '../../../../../src/layers/eye/globe/utils/irisFrontProfile';
import {
  IRIS_PROFILE_BINS,
  IRIS_PROFILE_INNER_MM,
  IRIS_PROFILE_STEP_MM,
} from '../../../../../src/layers/eye/globe/data/irisProfile.constants';

/** Rings of vertices round the axis, at `radii`, each at the height `heightAt` gives it. */
function rings(radii: readonly number[], heightAt: (radius: number) => number): Float32Array {
  return Float32Array.from(
    radii.flatMap((radius) =>
      [0, 1, 2, 3, 4, 5].flatMap((step) => {
        const angle = (step / 6) * 2 * Math.PI;
        return [radius * Math.cos(angle), radius * Math.sin(angle), heightAt(radius)];
      }),
    ),
  );
}

describe('irisFrontProfile', () => {
  it('reads a linear profile back at every entry, from vertices off the entry radii', () => {
    // Slope 1: an entry off by one bin would be 0.3 mm out.
    const heightAt = (radius: number): number => -8 + radius;
    const radii = Array.from({ length: 180 }, (_, i) => 1.95 + i * 0.027);
    const profile = irisFrontProfile(rings(radii, heightAt));
    expect(profile).toHaveLength(IRIS_PROFILE_BINS);
    profile.forEach((height, bin) =>
      expect(height).toBeCloseTo(heightAt(IRIS_PROFILE_INNER_MM + bin * IRIS_PROFILE_STEP_MM), 2),
    );
  });

  it('fills entries no vertex reaches from the nearest filled one', () => {
    const profile = irisFrontProfile(rings([3.5], () => -4.2));
    expect([...profile].every((height) => Math.abs(height + 4.2) < 1e-6)).toBe(true);
  });
});
