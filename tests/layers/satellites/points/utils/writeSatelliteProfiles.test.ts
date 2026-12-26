import { fake } from '../../../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { writeSatelliteProfiles } from '../../../../../src/layers/satellites/points/utils/writeSatelliteProfiles';
import { SATELLITE_PROFILES } from '../../../../../src/layers/satellites/points/data/satelliteProfiles';
import { SATELLITE_PROFILE_LAYOUT } from '../../../../../src/layers/satellites/points/data/satelliteProfileLayout.constants';
import type { SatellitePointRenderer } from '../../../../../src/layers/satellites/points/@types/SatellitePointRenderer';
import type { SatelliteProfileId } from '../../../../../src/layers/satellites/points/@types/SatelliteProfileId';
import type { Vec3 } from '../../../../../packages/shared/src/@types/math/Vec3';

describe('writeSatelliteProfiles', () => {
  it('writes each profile row at the layout stride', () => {
    const colors = Object.fromEntries(
      SATELLITE_PROFILES.map(({ id }) => [id, [0, 0, 0] as Vec3]),
    ) as Record<SatelliteProfileId, Vec3>;
    colors['starlink-v2-mini'] = [0.25, 0.5, 0.75];
    const writeBuffer = vi.fn();
    const points = fake<SatellitePointRenderer>({
      device: { queue: { writeBuffer } },
      resources: { profiles: {} },
    });

    writeSatelliteProfiles(points, colors);
    const profileScratch = writeBuffer.mock.calls[0]![2] as Float32Array;
    const row = SATELLITE_PROFILE_LAYOUT.size / 4;
    expect([...profileScratch.subarray(row, row + 3)]).toEqual([0.25, 0.5, 0.75]);
    expect(profileScratch[row + 3]).toBeCloseTo(SATELLITE_PROFILES[1]!.areaM2, 3);
    expect(profileScratch[row + 4]).toBe(SATELLITE_PROFILES[1]!.glintGain);
    expect(writeBuffer).toHaveBeenCalledOnce();
  });
});
