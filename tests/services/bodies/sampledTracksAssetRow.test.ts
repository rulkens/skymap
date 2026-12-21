import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SampledTracksAsset } from '../../../src/@types/scene/SampledTracksAsset';
import { sampledTracksAssetRow } from '../../../src/services/bodies/sampledTracksAssetRow';
import { createSampledTrailRenderer } from '../../../src/services/gpu/renderers/bodies/render/sampledTrailRenderer';
import { uploadedTrailGeometry } from '../../../src/services/gpu/renderers/bodies/utils/uploadedTrailGeometry';
import { fakeGpuDevice } from '../../helpers/gpu/fakeGpuDevice';
import { trajectoryRegistry } from '../../../src/services/bodies/trajectoryRegistry';
import { writeSampledTracks } from '../../../tools/utils/io/writeSampledTracks';
import { SAMPLED_BODIES } from '../../../src/data/bodies/sampledBodies';

const T0 = 2444000.5;
const GOOD = SAMPLED_BODIES[0]!.id;

afterEach(() => vi.unstubAllGlobals());

function trackFile(id: string): ArrayBuffer {
  const bytes = writeSampledTracks([
    {
      id,
      tDays: Float64Array.from([T0, T0 + 10]),
      posKm: Float64Array.from([1e9, 0, 0, 1e9, 0, 0]),
      velKmS: new Float32Array(6),
    },
  ]);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

describe('sampledTracksAssetRow', () => {
  it('a track that fails to fetch is absent while the others commit to the registry', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string) =>
        Promise.resolve(
          url.includes(`sampledTrack.${GOOD}.`)
            ? { ok: true, arrayBuffer: () => Promise.resolve(trackFile(GOOD)) }
            : { ok: false, status: 404, statusText: 'nf' },
        ),
      ),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const renderer = createSampledTrailRenderer(fakeGpuDevice(), 'rgba16float');
    const row = sampledTracksAssetRow({ sampledTrailRenderer: renderer });
    await row.slot.load(undefined);

    const asset = row.slot.current() as SampledTracksAsset;
    expect(asset.tracks.map((t) => t.id)).toEqual([GOOD]);
    expect(trajectoryRegistry.get(GOOD)).toBe(asset.tracks[0]);
    expect(asset.trails.map((t) => t.id)).toEqual([GOOD]);
    // The commit uploads the trails into the renderer, which the pass draws from.
    expect(uploadedTrailGeometry(renderer)!.tracks).toBe(asset.trails);
    expect(warn).toHaveBeenCalledTimes(SAMPLED_BODIES.length - 1);
    warn.mockRestore();
  });
});
