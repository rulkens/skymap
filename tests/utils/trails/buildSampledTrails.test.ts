/**
 * buildSampledTrails reads only the tracks it is given: these tests never fill
 * `trajectoryRegistry` (one module instance per test file), so a build that reaches for the
 * registry, or for `bodyPositionMpcAt`, finds no track and returns nothing.
 */
import { describe, expect, it } from 'vitest';
import { trajectoryRegistry } from '../../../src/services/bodies/trajectoryRegistry';
import { SCALE_UNITS } from '../../../src/data/scaleUnits';
import { buildSampledTrails } from '../../../src/utils/trails/buildSampledTrails';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';
import type { SampledTrack } from '../../../src/@types/scene/SampledTrack';
import WINDOWS from '../../fixtures/voyagerStopWindows.json';

const V1 = asSceneBodyId('voyager1');
const V2 = asSceneBodyId('voyager2');

const track = (id: 'voyager1' | 'voyager2'): SampledTrack => ({
  id,
  tDays: Float64Array.from(WINDOWS[id].tDays),
  posKm: Float64Array.from(WINDOWS[id].posKm),
  velKmS: Float32Array.from(WINDOWS[id].velKmS),
});

// One AU in Mpc, for the launch-pad vertex's distance from the Sun.
const AU_MPC = 149_597_870.7 * SCALE_UNITS.KM_TO_MPC;

describe('buildSampledTrails', () => {
  it('builds from the tracks it is given, with the registry empty', () => {
    expect(trajectoryRegistry.get('voyager1')).toBeUndefined();
    const [trail] = buildSampledTrails([track('voyager1')], [V1]);
    expect(trail!.id).toBe('voyager1');

    const { tDays, relMpc } = trail!.whole;
    const t = track('voyager1');
    // The launch climb comes first, then every sample of the track; the tessellation keeps the ends.
    expect(tDays.length).toBeGreaterThan(t.tDays.length);
    expect(tDays.at(-1)).toBe(t.tDays.at(-1));
    const last = 3 * (tDays.length - 1);
    for (let k = 0; k < 3; k++) {
      expect(relMpc[last + k]).toBeCloseTo(
        t.posKm[t.posKm.length - 3 + k]! * SCALE_UNITS.KM_TO_MPC,
        12,
      );
    }
    // The first vertex is the launch pad, found through the planet ephemerides: ~1 AU from the Sun.
    expect(Math.hypot(relMpc[0]!, relMpc[1]!, relMpc[2]!) / AU_MPC).toBeCloseTo(1, 1);
  });

  it('leaves out an id with no track, whatever order the ids come in', () => {
    const trails = buildSampledTrails([track('voyager2')], [V1, V2]);
    expect(trails.map((t) => t.id)).toEqual(['voyager2']);
  });
});
