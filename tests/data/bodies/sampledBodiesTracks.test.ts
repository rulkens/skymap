import { describe, expect, it } from 'vitest';

import { SAMPLED_BODIES } from '../../../src/data/bodies/sampledBodies';
import { BODY_SAMPLED_TRAIL_ROWS } from '../../../src/layers/body/sampledTrails/data/bodySampledTrailRows';
import { MISSION_TRAIL_ROWS } from '../../../src/layers/missions/trails/data/missionTrailRows';
import { HORIZONS_BODIES } from '../../../tools/bodies/horizonsBodies';

// The sampled-tracks row fetches one file per sampled body; a mismatch fails silently: the trail
// never draws, or the row fetches a track file the builder never writes.
describe('the sampled bodies and their tracks', () => {
  it('draws a trail only for a body whose track is loaded', () => {
    const loaded = SAMPLED_BODIES.map((b) => b.id);
    for (const { id } of [...BODY_SAMPLED_TRAIL_ROWS, ...MISSION_TRAIL_ROWS]) {
      expect(loaded, id).toContain(id);
    }
  });

  it('loads only tracks the builder writes', () => {
    const built = HORIZONS_BODIES.filter((b) => b.vectors === 'state').map((b) => b.id);
    for (const { id } of SAMPLED_BODIES) expect(built, id).toContain(id);
  });
});
