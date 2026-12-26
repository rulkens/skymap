/**
 * The profile table's capacity against the WGSL array length (the uniform structs and the
 * instance stream are laid out from the WGSL itself). A drift reads garbage on hardware, silently.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SATELLITE_PROFILE_CAPACITY } from '../../../../src/layers/satellites/points/data/satelliteProfileCapacity';

const vertex = readFileSync(
  join(process.cwd(), 'src/services/gpu/shaders/satellites/points/vertex.wesl'),
  'utf-8',
);

describe('satellites/points/vertex.wesl parity', () => {
  it('the profile table holds SATELLITE_PROFILE_CAPACITY rows', () => {
    const length = vertex.match(/var<uniform> profiles: array<SatelliteProfile, (\d+)>/)![1]!;
    expect(Number(length)).toBe(SATELLITE_PROFILE_CAPACITY);
  });
});
