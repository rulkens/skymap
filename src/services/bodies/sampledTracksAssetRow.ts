import type { AssetWiringRow } from '../../@types/loading/AssetWiringRow';
import type { SampledTrack } from '../../@types/scene/SampledTrack';
import type { SampledTracksAsset } from '../../@types/scene/SampledTracksAsset';
import { createAssetSlot } from '../../../packages/shared/src/services/loading/AssetSlot';
import { dataUrl } from '../../../packages/shared/src/services/loading/fetchWithProgress';
import { SAMPLED_BODIES } from '../../data/bodies/sampledBodies';
import { runTask } from '../taskPool/runTask';
import { parseSampledTracks } from './parseSampledTracks';
import { trajectoryRegistry } from './trajectoryRegistry';

/** Core's one row for the sampled tracks; `committedSampledTrails` reads its slot by this key. */
export const SAMPLED_TRACKS_KEY = 'sampled-tracks';

async function fetchTrack(id: string, signal: AbortSignal): Promise<SampledTrack[]> {
  try {
    const response = await fetch(dataUrl(`sampledTrack.${id}.bin`), { signal });
    if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);
    return parseSampledTracks(await response.arrayBuffer());
  } catch (error) {
    if (signal.aborted) throw error;
    console.warn(`sampledTracksAssetRow: track ${id} unavailable; it stays absent`, error);
    return [];
  }
}

/**
 * Core's asset row for the sampled bodies' ephemeris tracks and the trails cut from them. Fetch
 * parses every track (a failed one warns and stays absent; the others load) and builds the trails
 * in a worker; commit puts the same track objects in `trajectoryRegistry`, which the per-frame
 * readers consult, and the pass draws the slot's trails. Demanded always, ranked behind every
 * Layer row: the tracks are small, and no first frame waits on them.
 */
export function sampledTracksAssetRow(): AssetWiringRow {
  const ids = SAMPLED_BODIES.map((body) => body.id);
  return {
    key: SAMPLED_TRACKS_KEY,
    slot: createAssetSlot<SampledTracksAsset, void>({
      name: SAMPLED_TRACKS_KEY,
      fetch: async (_req, signal) => {
        const tracks = (await Promise.all(ids.map((id) => fetchTrack(id, signal)))).flat();
        return { tracks, trails: await runTask('sampledTrails', tracks, ids) };
      },
      commit: async ({ tracks }) => {
        for (const track of tracks) trajectoryRegistry.set(track);
      },
    }),
    req: () => undefined,
    demand: 'always',
    priority: 1100,
  };
}
