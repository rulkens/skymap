import { expect, it } from 'vitest';
import type { EyeMeshPart } from '../../../../../../src/layers/eye/globe/@types/geometry/EyeMeshPart';
import type { EyeSurface } from '../../../../../../src/layers/eye/globe/@types/geometry/EyeSurface';
import { tendonMelt } from '../../../../../../src/layers/eye/globe/utils/mesh/tendonMelt';

const RADIUS_MM = 12;
const RING_STEP_MM = 0.25;
const RINGS = 61;
// whole_eye.py's eight-vertex ribbon: across (in widths) and up (in thicknesses), v = 1 - k / 8.
const ACROSS = [1, 0.55, 0, -0.55, -1, -0.55, 0, 0.55].map((value) => value / 2);
const UP = [0.5, 1, 1, 1, 0.5, 0, 0, 0];
const [WIDTH_MM, THICK_MM, GAP_MM] = [10, 0.4, 0.05];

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
      indices.push(a, a + segments + 1, a + 1, a + 1, a + segments + 1, a + segments + 2);
    }
  return {
    positions: Float32Array.from(positions, (value) => value * RADIUS_MM),
    normals: Float32Array.from(positions),
    indices: Uint32Array.from(indices),
  };
}

// A tendon band lying `liftMm` over the globe along a meridian from its insertion at the pole,
// with its fibre frame (mm along, mm from a junction far behind, v).
function band(liftMm: number): { part: EyeSurface; frames: Float32Array } {
  const positions: number[] = [];
  const normals: number[] = [];
  const frames: number[] = [];
  for (let ring = 0; ring < RINGS; ring++) {
    const angle = (ring * RING_STEP_MM) / RADIUS_MM;
    for (let k = 0; k < 8; k++) {
      const direction = [Math.sin(angle), (ACROSS[k]! * WIDTH_MM) / RADIUS_MM, Math.cos(angle)];
      const size = Math.hypot(...direction);
      const radius = RADIUS_MM + GAP_MM + liftMm + UP[k]! * THICK_MM;
      positions.push(...direction.map((value) => (value / size) * radius));
      const facing =
        k === 0 || k === 4
          ? [0, Math.sign(ACROSS[k]!), 0]
          : direction.map((value) => (Math.sign(UP[k]! - 0.5) * value) / size);
      normals.push(...facing);
      frames.push(ring * RING_STEP_MM, ring * RING_STEP_MM - 40, 1 - k / 8);
    }
  }
  const part = {
    node: 'band',
    material: null,
    positions: Float32Array.from(positions),
    normals: Float32Array.from(normals),
    uvs: new Float32Array(2 * RINGS * 8),
    occlusion: null,
    indices: new Uint32Array(0),
  };
  return { part, frames: Float32Array.from(frames) };
}

const radiusOf = (positions: Float32Array, vertex: number) =>
  Math.hypot(...positions.subarray(3 * vertex, 3 * vertex + 3));

it('lays the insertion onto the sclera, thins the side edges, and leaves the rest of the band alone', () => {
  const { part, frames } = band(0);
  const { part: melted, melt } = tendonMelt([part], frames, sphere(128, 256));
  for (let k = 0; k < 8; k++)
    expect(Math.abs(radiusOf(melted.positions, k) - RADIUS_MM)).toBeLessThan(0.02);
  expect(melt[2]).toBeCloseTo(1, 5);
  // The face's normal at the insertion is the sclera's; the underside's still faces in.
  expect(melted.normals[3 * 2 + 2]).toBeGreaterThan(0.999);
  expect(melted.normals[3 * 6 + 2]).toBeLessThan(-0.999);
  // 4 mm along: the side edge is still half sunk, the midline face has its full thickness back.
  const ringAt4 = 8 * (4 / RING_STEP_MM);
  const [edge, mid] = [ringAt4, ringAt4 + 2];
  expect(radiusOf(melted.positions, edge)).toBeLessThan(radiusOf(part.positions, edge) - 0.05);
  expect(radiusOf(melted.positions, mid)).toBeCloseTo(radiusOf(part.positions, mid), 5);
  expect(melt[mid]).toBe(0);
});

it('melts belly and tendon alike where their two surfaces share the junction ring', () => {
  const { part, frames } = band(0.3);
  // Lifting off the globe along, so its contact varies across the junction ring at 1.5 mm.
  const positions = part.positions.map(
    (value, index) => value * (1 + (0.1 * frames[index - (index % 3)]!) / RADIUS_MM),
  );
  const split = 6 * 8;
  const surface = (from: number, to: number) => ({
    ...part,
    positions: positions.slice(3 * from, 3 * to),
    normals: part.normals.slice(3 * from, 3 * to),
    uvs: null,
  });
  const { melt } = tendonMelt(
    [surface(0, split + 8), surface(split, RINGS * 8)],
    Float32Array.from([...frames.slice(0, 3 * (split + 8)), ...frames.slice(3 * split)]),
    sphere(128, 256),
  );
  const [belly, tendon] = [melt.slice(split, split + 8), melt.slice(split + 8, split + 16)];
  expect(Math.max(...belly)).toBeGreaterThan(0.1);
  belly.forEach((weight, k) => expect(tendon[k]).toBeCloseTo(weight, 6));
});

it('ends the fusion at the belly when the tendon is shorter than the fusion ramp', () => {
  // The inferior oblique: a 1.5 mm tendon, its belly lying on the globe right behind it.
  const { part, frames } = band(0);
  const shortTendon = frames.map((value, index) =>
    index % 3 === 1 ? frames[index - 1]! - 1.5 : value,
  );
  const { part: melted, melt } = tendonMelt([part], shortTendon, sphere(128, 256));
  const mid = 8 * (2.5 / RING_STEP_MM) + 2;
  expect(melt[mid]).toBe(0);
  expect(radiusOf(melted.positions, mid)).toBeCloseTo(radiusOf(part.positions, mid), 5);
  expect(melt[8 * (0.75 / RING_STEP_MM) + 2]).toBeGreaterThan(0.3);
});

it('leaves a band that rides clear of the globe untouched', () => {
  const { part, frames } = band(1.5);
  const { part: melted, melt } = tendonMelt([part], frames, sphere(128, 256));
  expect(melted.positions).toEqual(part.positions);
  expect(melt.every((weight) => weight === 0)).toBe(true);
});
