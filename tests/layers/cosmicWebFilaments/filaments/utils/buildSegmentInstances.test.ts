import { describe, it, expect } from 'vitest';
import { buildSegmentInstances } from '../../../../../src/layers/cosmicWebFilaments/filaments/utils/buildSegmentInstances';
import type { FilamentCloud } from '../../../../../src/layers/cosmicWebFilaments/@types/FilamentCloud';

describe('buildSegmentInstances', () => {
  it('emits one instance per consecutive vertex pair within each strip', () => {
    // Two strips: A (3 verts → 2 segments), B (2 verts → 1 segment) = 3 segments
    const cloud: FilamentCloud = {
      stripCount: 2,
      vertexCount: 5,
      stripOffsets: new Uint32Array([0, 3, 5]),
      vertices: new Float32Array([
        10, 20, 30, 0.9, 11, 21, 31, 0.8, 12, 22, 32, 0.7, 40, 50, 60, 0.6, 41, 51, 61, 0.5,
      ]),
    };
    const { segmentCount, startPos, startDensity, endPos, endDensity } =
      buildSegmentInstances(cloud);
    expect(segmentCount).toBe(3);
    // Strip A gives (v0, v1) and (v1, v2); strip B gives (v3, v4), never (v2, v3).
    expect(Array.from(startPos)).toEqual([10, 20, 30, 11, 21, 31, 40, 50, 60]);
    expect(Array.from(endPos)).toEqual([11, 21, 31, 12, 22, 32, 41, 51, 61]);
    // Densities are f32, so compare against the f32 round trip of the literals.
    expect(Array.from(startDensity)).toEqual(Array.from(new Float32Array([0.9, 0.8, 0.6])));
    expect(Array.from(endDensity)).toEqual(Array.from(new Float32Array([0.8, 0.7, 0.5])));
  });

  it('handles zero strips', () => {
    const cloud: FilamentCloud = {
      stripCount: 0,
      vertexCount: 0,
      stripOffsets: new Uint32Array([0]),
      vertices: new Float32Array(0),
    };
    const result = buildSegmentInstances(cloud);
    expect(result.segmentCount).toBe(0);
    expect(result.startPos.length).toBe(0);
  });
});
