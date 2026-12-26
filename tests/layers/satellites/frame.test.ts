import { fake } from '../../helpers/fake';
import { describe, expect, it, vi } from 'vitest';
import { writeSatelliteProfiles } from '../../../src/layers/satellites/points/utils/writeSatelliteProfiles';
import { satellitesPlanner } from '../../../src/layers/satellites/frame';
import { SATELLITE_PROFILES } from '../../../src/layers/satellites/points/data/satelliteProfiles';
import { julianDaysToUnixMs } from '../../../src/utils/time/julianDaysToUnixMs';
import type { SatellitesRuntime } from '../../../src/layers/satellites/@types/SatellitesRuntime';
import type { SatelliteColors } from '../../../src/layers/satellites/@types/SatelliteColors';
import type { PassState } from '../../../src/@types/engine/frame/PassState';
import type { ReadyFrameContext } from '../../../src/@types/engine/frame/ReadyFrameContext';

const SIM_DAYS = 2461000;
const SNAPSHOT = { simDays: SIM_DAYS, nowMs: 1000 } as ReadyFrameContext;
const FADE = { active: 1, debris: 1, other: 1 } as never;

vi.mock('../../../src/layers/satellites/points/utils/writeSatelliteProfiles', () => ({
  writeSatelliteProfiles: vi.fn(),
}));

function planThrough() {
  const planner = satellitesPlanner(
    fake<SatellitesRuntime>({
      renderer: {},
      propagator: {
        catalog: () => ({
          fetchedAtMs: julianDaysToUnixMs(SIM_DAYS),
          classCode: new Uint8Array(0),
        }),
        latest: () => null,
        request: vi.fn(),
      },
      simRate: { observe: vi.fn() },
      scheduleWake: vi.fn(),
    }),
  );
  return (colors: SatelliteColors) =>
    planner.plan(
      SNAPSHOT,
      [],
      fake<PassState>({ settings: { satelliteTuning: { colors } } }),
      FADE,
    );
}

function colorsOf(red: number): SatelliteColors {
  return Object.fromEntries(
    SATELLITE_PROFILES.map(({ id }) => [id, [red, 0, 0]]),
  ) as unknown as SatelliteColors;
}

describe('satellitesPlanner', () => {
  it('the profile table is written once per colour object', () => {
    const writeProfiles = vi.mocked(writeSatelliteProfiles);
    const plan = planThrough();
    const colors = colorsOf(0.1);

    plan(colors);
    plan(colors);
    expect(writeProfiles).toHaveBeenCalledTimes(1);

    plan(colorsOf(0.2));
    expect(writeProfiles).toHaveBeenCalledTimes(2);
    expect(writeProfiles.mock.calls[1]![1]['starlink-v2-mini'][0]).toBeCloseTo(0.2);
  });
});
