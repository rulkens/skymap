/**
 * Unit test for starCatalogFetcher: the Gaia row names the tier-less octree index by its
 * `binBaseName`. fetchWithProgress is stubbed with a synthetic in-memory index.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../../../packages/shared/src/services/loading/fetchWithProgress', () => ({
  dataUrl: (path: string) => `/data/${path}`,
  fetchWithProgress: vi.fn(),
}));

import { starCatalogFetcher } from '../../../../../src/layers/starCatalog/survey/load/starCatalogFetcher';
import { fetchWithProgress } from '../../../../../packages/shared/src/services/loading/fetchWithProgress';
import { encodeOctreeObject } from '../../../../../tools/octree/encodeOctreeObject';
import { NO_CHUNK_REF } from '../../../../../src/data/octree/octreeFormat';
import type { OctreeChunkRef } from '../../../../../src/@types/octree/OctreeChunkRef';
import type { ColumnId } from '../../../../../src/@types/octree/ColumnId';
import type { OctreeRawColumn } from '../../../../../tools/@types/octree/OctreeRawColumn';
import { STAR_COLUMN_SCHEMA } from '../../../../../src/data/octree/starOctreeFamily';

/** A one-row index (the root, one own record) naming two chunks it does not carry. */
function synthIndex(chunks: readonly OctreeChunkRef[]): Uint8Array {
  const nodes = {
    count: 1,
    morton: new Uint32Array([0]),
    level: new Uint8Array([4]),
    childMask: new Uint8Array([0]),
    firstRecord: new Uint32Array([0]),
    ownCount: new Uint32Array([1]),
    blobCount: new Uint32Array([0]),
    chunkRef: new Uint32Array([NO_CHUNK_REF]),
  };
  return encodeOctreeObject(
    {
      kind: 'index',
      family: 'star',
      grid: { bits: 4, origin: [0, 0, 0], cellEdge: 10 },
      stratify: { thr: 0.16, mLim: 10, refUnit: 10 },
      chunkCapacity: 64,
      chunkNodeCap: 8,
      nodes: 1,
      records: 1,
      columns: STAR_COLUMN_SCHEMA,
      stats: { starCount: 1, chunkCount: chunks.length },
      chunks,
    },
    nodes,
    STAR_COLUMN_SCHEMA,
    new Map<ColumnId, OctreeRawColumn>([
      ['offset', new Uint16Array(3)],
      ['absMag', new Uint8Array(1)],
      ['colourIndex', new Uint8Array(1)],
    ]),
  );
}

describe('starCatalogFetcher', () => {
  beforeEach(() => {
    vi.mocked(fetchWithProgress).mockReset();
  });

  it('fetches the v2 index by base name, with no tier', async () => {
    const chunk = {
      id: 0,
      recordBase: 0,
      level: 2,
      morton: 0,
      roots: [0],
      hash: 'abcd1234',
      bytes: 100,
      nodes: 1,
      records: 1,
    };
    const bytes = synthIndex([chunk, { ...chunk, morton: 1 }]);
    vi.mocked(fetchWithProgress).mockResolvedValueOnce(bytes.slice().buffer);

    const decoded = await starCatalogFetcher(
      { source: 'gaiaStars', tier: 'large' },
      new AbortController().signal,
      () => {},
    );

    expect(vi.mocked(fetchWithProgress).mock.calls[0]![0]).toMatch(/star-catalog\/v2\/stars\.bin$/);
    expect(decoded.chunks.length).toBe(2);
  });
});
