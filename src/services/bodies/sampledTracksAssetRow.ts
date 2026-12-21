import type { EngineGpuHandles } from '../../@types/engine/handles/EngineGpuHandles';
import type { AssetWiringRow } from '../../@types/loading/AssetWiringRow';
import type { SampledTrack } from '../../@types/scene/SampledTrack';
import type { SampledTracksAsset } from '../../@types/scene/SampledTracksAsset';
import { createAssetSlot } from '../../../packages/shared/src/services/loading/AssetSlot';
import { dataUrl } from '../../../packages/shared/src/services/loading/fetchWithProgress';
import { SAMPLED_BODIES } from '../../data/bodies/sampledBodies';
import { uploadTrailGeometry } from '../gpu/renderers/bodies/utils/uploadTrailGeometry';
import { runTask } from '../taskPool/runTask';
import { parseSampledTracks } from './parseSampledTracks';
import { trajectoryRegistry } from './trajectoryRegistry';

/** Core's one row for the sampled tracks. */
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
 * readers consult, and uploads the trails to core's sampled-trail renderer, which the pass draws. Demanded always, ranked near the front:
 * `deriveBodyStates` places every sampled body from the registry this commit fills.
 */
export function sampledTracksAssetRow(
  gpu: Pick<EngineGpuHandles, 'sampledTrailRenderer'>,
): AssetWiringRow<SampledTracksAsset, void> {
  const ids = SAMPLED_BODIES.map((body) => body.id);
  return {
    key: SAMPLED_TRACKS_KEY,
    slot: createAssetSlot<SampledTracksAsset, void>({
      name: SAMPLED_TRACKS_KEY,
      fetch: async (_req, signal) => {
        const tracks = (await Promise.all(ids.map((id) => fetchTrack(id, signal)))).flat();
        return { tracks, trails: await runTask('sampledTrails', tracks, ids) };
      },
      commit: async ({ tracks, trails }) => {
        for (const track of tracks) trajectoryRegistry.set(track);
        if (gpu.sampledTrailRenderer) uploadTrailGeometry(gpu.sampledTrailRenderer, trails);
      },
    }),
    req: () => undefined,
    demand: 'always',
    // Right after the Earth mesh (2): body positions and focus links wait on these tracks, so a late
    // rung (91 measured +1.6 s on a cold `#focus=body-voyager1`) holds the whole scene back.
    priority: 3,
  };
}
