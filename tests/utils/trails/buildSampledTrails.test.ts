import { describe, expect, it } from 'vitest';
import { trajectoryRegistry } from '../../../src/services/bodies/trajectoryRegistry';
import { buildSampledTrails } from '../../../src/utils/trails/buildSampledTrails';
import { asSceneBodyId } from '../../../src/utils/scene/asSceneBodyId';
import { loadVoyagerStopWindows } from '../../helpers/missions/loadVoyagerStopWindows';

const IDS = [asSceneBodyId('voyager1'), asSceneBodyId('voyager2')];

describe('buildSampledTrails', () => {
  it('over passed tracks equals the registry-backed result', () => {
    loadVoyagerStopWindows();
    const tracks = IDS.map((id) => trajectoryRegistry.get(id)!);
    const fromRegistry = buildSampledTrails(tracks, IDS);
    // A track the registry never held: the same data in fresh objects, as a worker clone has it.
    const cloned = structuredClone(tracks);
    expect(fromRegistry).toHaveLength(2);
    expect(buildSampledTrails(cloned, IDS)).toEqual(fromRegistry);
  });

  it('skips an id with no track', () => {
    expect(buildSampledTrails([], IDS)).toEqual([]);
  });
});
