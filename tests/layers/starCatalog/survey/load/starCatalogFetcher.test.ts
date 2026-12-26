/**
 * Unit test for starCatalogFetcher: the Gaia row names the tier-less octree index by its
 * `binBaseName`. fetchWithProgress is stubbed with a committed `tiny` fixture index.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../../../packages/shared/src/services/loading/fetchWithProgress', () => ({
  dataUrl: (path: string) => `/data/${path}`,
  fetchWithProgress: vi.fn(),
}));

import { starCatalogFetcher } from '../../../../../src/layers/starCatalog/survey/load/starCatalogFetcher';
import { fetchWithProgress } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { starOctreeFixturePath } from '../../../../helpers/octree/starOctreeFixturePath';

describe('starCatalogFetcher', () => {
  beforeEach(() => {
    vi.mocked(fetchWithProgress).mockReset();
  });

  it('fetches the v2 index by base name, with no tier', async () => {
    const bytes = readFileSync(join(starOctreeFixturePath('tiny'), 'stars.bin'));
    vi.mocked(fetchWithProgress).mockResolvedValueOnce(new Uint8Array(bytes).buffer);

    const decoded = await starCatalogFetcher(
      { source: 'gaiaStars', tier: 'large' },
      new AbortController().signal,
      () => {},
    );

    expect(vi.mocked(fetchWithProgress).mock.calls[0]![0]).toMatch(/star-catalog\/v2\/stars\.bin$/);
    expect(decoded.chunks.length).toBe(1);
  });
});
