/**
 * satellites/points/io.wesl vs satellitePointRenderer layout parity: the instance struct against the
 * attribute table, and the profile table's capacity (the uniform structs
 * are laid out from the WGSL itself). A drift reads garbage on hardware, silently.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  SATELLITE_INSTANCE_ATTRIBUTES,
  SATELLITE_INSTANCE_STRIDE,
} from '../../../../src/layers/satellites/points/data/satelliteInstanceLayout.constants';
import { SATELLITE_PROFILE_CAPACITY } from '../../../../src/layers/satellites/points/data/satelliteProfileCapacity';

const io = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/satellites/points/io.wesl'),
  'utf-8',
);
const vertex = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/satellites/points/vertex.wesl'),
  'utf-8',
);

describe('satellites/points/io.wesl parity', () => {
  it('SatelliteInstance locations and offsets match the attribute table', () => {
    const body = io.match(/struct SatelliteInstance \{([\s\S]*?)\n\};/)![1]!;
    const formatOf: Record<string, [GPUVertexFormat, number]> = {
      'vec3<f32>': ['float32x3', 12],
      u32: ['uint32', 4],
    };
    let at = 0;
    const fields = [...body.matchAll(/@location\((\d+)\)\s+\w+\s*:\s*(vec3<f32>|u32),/g)].map(
      (m) => {
        const [format, size] = formatOf[m[2]!]!;
        const row = [Number(m[1]), at, format];
        at += size;
        return row;
      },
    );
    expect(
      SATELLITE_INSTANCE_ATTRIBUTES.map((a) => [a.shaderLocation, a.offset, a.format]),
    ).toEqual(fields);
    expect(SATELLITE_INSTANCE_STRIDE).toBe(at);
  });

  it('the profile table holds SATELLITE_PROFILE_CAPACITY rows', () => {
    const length = vertex.match(/var<uniform> profiles: array<SatelliteProfile, (\d+)>/)![1]!;
    expect(Number(length)).toBe(SATELLITE_PROFILE_CAPACITY);
  });
});
