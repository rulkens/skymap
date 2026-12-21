/**
 * sampledTrail/io.wesl vs the vertex-layout parity: the vertex struct against
 * the endpoint attribute table. A drift reads garbage on hardware, silently.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SAMPLED_TRAIL_VERTEX_LAYOUT } from '../../../../src/services/gpu/renderers/bodies/render/layouts/sampledTrailVertexLayout';
import { SAMPLED_TRAIL_VERTEX_STRIDE } from '../../../../src/services/gpu/renderers/bodies/data/sampledTrailVertexStride.constants';

const io = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/bodies/sampledTrail/io.wesl'),
  'utf-8',
);

describe('sampledTrail/io.wesl parity', () => {
  it('TrailSegment locations, types and offsets match the endpoint attribute table', () => {
    const body = io.match(/struct TrailSegment \{([\s\S]*?)\n\};/)![1]!;
    const fields = [...body.matchAll(/@location\((\d+)\)\s+(\w+)\s*:\s*vec3<f32>,/g)].map((m) => ({
      location: Number(m[1]),
      name: m[2]!,
    }));
    expect(fields).toEqual([
      { location: 0, name: 'aHi' },
      { location: 1, name: 'aLo' },
      { location: 2, name: 'bHi' },
      { location: 3, name: 'bLo' },
    ]);
    const attrs = SAMPLED_TRAIL_VERTEX_LAYOUT.flatMap((b) => [...b.attributes]);
    for (const f of fields) {
      const a = attrs.find((x) => x.shaderLocation === f.location)!;
      expect(a.format).toBe('float32x3');
      expect(a.offset).toBe((f.location % 2) * 12);
    }
    expect(SAMPLED_TRAIL_VERTEX_STRIDE).toBe(24);
  });
});
