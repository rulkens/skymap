import { expect, it } from 'vitest';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';
import type { EyeMeshPart } from '../../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import { surfaceFootFinder } from '../../../../../../src/layers/eye/globe/utils/mesh/surfaceFootFinder';

const RADIUS_MM = 12;

// A latitude–longitude sphere about the origin, triangles ~0.3 mm like the eye's sclera.
function sphere(rings: number, segments: number): EyeMeshPart {
  const positions: number[] = [];
  const indices: number[] = [];
  for (let ring = 0; ring <= rings; ring++)
    for (let segment = 0; segment <= segments; segment++) {
      const [polar, azimuth] = [(Math.PI * ring) / rings, (2 * Math.PI * segment) / segments];
      positions.push(
        Math.sin(polar) * Math.cos(azimuth),
        Math.sin(polar) * Math.sin(azimuth),
        Math.cos(polar),
      );
    }
  for (let ring = 0; ring < rings; ring++)
    for (let segment = 0; segment < segments; segment++) {
      const a = ring * (segments + 1) + segment;
      const b = a + segments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  return {
    positions: Float32Array.from(positions, (value) => value * RADIUS_MM),
    normals: Float32Array.from(positions),
    indices: Uint32Array.from(indices),
  };
}

it('finds the nearest surface point and its normal from either side, within reach only', () => {
  const footOf = surfaceFootFinder(sphere(128, 256), 1.2);
  let worst = 0;
  for (let k = 0; k < 400; k++) {
    // A spread of directions (golden-angle spiral) at heights from 1 mm inside to 1 mm outside.
    const z = 1 - (2 * (k + 0.5)) / 400;
    const azimuth = k * 2.39996;
    const direction: Vec3 = [
      Math.sqrt(1 - z * z) * Math.cos(azimuth),
      Math.sqrt(1 - z * z) * Math.sin(azimuth),
      z,
    ];
    const height = ((k % 9) - 4) / 4;
    const foot = footOf(direction.map((value) => value * (RADIUS_MM + height)) as Vec3);
    expect(foot).not.toBeNull();
    const radius = Math.hypot(...foot!.position);
    const along = foot!.position.map((value, axis) => value / radius - direction[axis]!);
    worst = Math.max(worst, Math.hypot(...along));
    expect(
      foot!.normal.reduce((sum, value, axis) => sum + value * direction[axis]!, 0),
    ).toBeGreaterThan(0.9999);
  }
  // Directions agree to well under a triangle (0.3 mm on 12 mm is 0.025 rad).
  expect(worst).toBeLessThan(2e-3);
  expect(footOf([0, 0, RADIUS_MM + 1.5])).toBeNull();
});
