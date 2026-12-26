import { fake } from '../../helpers/fake';
/**
 * The chunk stream over a stubbed fetch: request order under a full pool, the
 * landing and eviction writes it drives, the two ways a fetch can come to
 * nothing (failed, or evicted before it landed), and nesting: a chunk's ref is
 * learnt from its parent, and a parent's eviction takes its descendants first.
 */
import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { createOctreeChunkStream } from '../../../src/services/octree/octreeChunkStream';
import {
  OCTREE_CHUNK_MAGIC,
  OCTREE_INDEX_MAGIC,
  octreeChunkFileName,
} from '../../../src/data/octree/octreeFormat';
import { octreeChunkPath } from '../../../src/utils/octree/octreeChunkPath';
import { starColumnsOf } from '../../../src/layers/starCatalog/survey/utils/starColumnsOf';
import { readOctreeFileHeader } from '../../../tools/utils/io/readOctreeFileHeader';
import { starOctreeFixturePath } from '../../helpers/octree/starOctreeFixturePath';
import type { Octree } from '../../../src/@types/octree/Octree';
import type { OctreeChunkHeader } from '../../../src/@types/octree/OctreeChunkHeader';
import type { OctreeChunkRef } from '../../../src/@types/octree/OctreeChunkRef';
import type { OctreeIndexHeader } from '../../../src/@types/octree/OctreeIndexHeader';
import type { StarColumns } from '../../../src/layers/starCatalog/survey/@types/StarColumns';
import { STAR_COLUMN_SCHEMA } from '../../../src/data/octree/starOctreeFamily';

const DIR = starOctreeFixturePath('chunked');
const fileOf = (ref: OctreeChunkRef) => join(DIR, 'stars', octreeChunkFileName(ref));
const childrenOf = (ref: OctreeChunkRef): readonly OctreeChunkRef[] =>
  readOctreeFileHeader<OctreeChunkHeader>(fileOf(ref), OCTREE_CHUNK_MAGIC).chunks;

const INDEX = readOctreeFileHeader<OctreeIndexHeader>(join(DIR, 'stars.bin'), OCTREE_INDEX_MAGIC);
/**
 * The `chunked` fixture's topology: a root chunk (`PARENT`) with a child (`CHILD`) that has its own
 * child (`GRAND`), plus two index chunks (`OTHER_A`, `OTHER_B`) outside that line.
 */
const PARENT = INDEX.chunks.find((r) => childrenOf(r).some((c) => childrenOf(c).length > 0))!;
const CHILD = childrenOf(PARENT).find((c) => childrenOf(c).length > 0)!;
const GRAND = childrenOf(CHILD)[0]!;
const [OTHER_A, OTHER_B] = INDEX.chunks.filter((r) => r.id !== PARENT.id);
/** Test names for the five chunks the stream tests drive. */
const REFS: Readonly<Record<number, OctreeChunkRef>> = {
  0: PARENT,
  1: OTHER_A!,
  2: OTHER_B!,
  3: CHILD,
  4: GRAND,
};

// The stream reads only the index's family, refs, chunk count and the schema a chunk decodes against.
const OCTREE = fake<Octree<StarColumns>>({
  family: 'star',
  chunks: INDEX.chunks,
  chunkCount: INDEX.stats.chunkCount,
  columns: STAR_COLUMN_SCHEMA,
});

/** The fixture file of test chunk `id`. */
function chunkBytes(id: number): ArrayBuffer {
  return new Uint8Array(readFileSync(fileOf(REFS[id]!))).buffer;
}

const pathOf = (id: number) => octreeChunkPath('star', 'stars', REFS[id]!);
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

/** A stream whose fetches wait until the test resolves them by chunk ref. */
function harness(slots: number) {
  const pending = new Map<string, (buf: ArrayBuffer | null) => void>();
  const fetchChunk = vi.fn(
    (path: string) => new Promise<ArrayBuffer | null>((resolve) => pending.set(path, resolve)),
  );
  const upload = vi.fn();
  const evict = vi.fn();
  const stream = createOctreeChunkStream({
    octree: OCTREE,
    format: {
      chunkPath: (ref) => octreeChunkPath('star', 'stars', ref),
      decodeRecords: starColumnsOf,
    },
    slots,
    requestRender: () => {},
    upload,
    evict,
    fetchChunk,
  });
  const land = async (ref: number, buf: ArrayBuffer | null = chunkBytes(ref)) => {
    pending.get(pathOf(ref))!(buf);
    await flush();
  };
  return { stream, fetchChunk, upload, evict, land };
}

describe('octreeChunkStream', () => {
  it('update touches resident chunks and requests in descending priority until the pool refuses', async () => {
    const { stream, fetchChunk, evict, land } = harness(2);
    stream.update(
      1,
      [],
      [
        { chunkRef: REFS[1]!.id, priority: 9 },
        { chunkRef: REFS[0]!.id, priority: 3 },
        { chunkRef: REFS[2]!.id, priority: 1 },
      ],
    );
    expect(fetchChunk.mock.calls.map(([path]) => path)).toEqual([pathOf(1), pathOf(0)]);

    await land(0);
    await land(1);
    stream.update(2, [REFS[0]!.id, REFS[1]!.id], [{ chunkRef: REFS[2]!.id, priority: 50 }]);
    expect(fetchChunk).toHaveBeenCalledTimes(2);
    expect(evict).not.toHaveBeenCalled();
  });

  it('a landed chunk is uploaded to its slot and bumps the epoch; eviction evicts the slot and bumps it again', async () => {
    const { stream, upload, evict, land } = harness(1);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    await land(0);

    expect(upload).toHaveBeenCalledOnce();
    expect(upload.mock.calls[0]![0]).toBe(0);
    expect(upload.mock.calls[0]![1]).toMatchObject({
      ref: REFS[0],
      parent: null,
      records: { count: REFS[0]!.records },
    });
    expect(stream.epoch()).toBe(1);
    expect(stream.resident(REFS[0]!.id)).toBe(upload.mock.calls[0]![1]);

    stream.update(2, [], [{ chunkRef: REFS[1]!.id, priority: 1 }]);
    expect(evict).toHaveBeenCalledWith(0, null);
    expect(stream.epoch()).toBe(2);
    expect(stream.resident(REFS[0]!.id)).toBeNull();
  });

  it('a failed fetch marks the chunk failed and never re-enqueues it', async () => {
    const { stream, fetchChunk, land } = harness(1);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    await land(0, null);
    // Recycle the failed key's slot, so only the stream's own memory can refuse it.
    stream.update(2, [], [{ chunkRef: REFS[1]!.id, priority: 1 }]);
    await land(1);
    stream.update(3, [], [{ chunkRef: REFS[0]!.id, priority: 99 }]);

    expect(fetchChunk.mock.calls.map(([path]) => path)).toEqual([pathOf(0), pathOf(1)]);
    expect(stream.inFlightCount()).toBe(0);
    expect(stream.resident(REFS[1]!.id)).not.toBeNull();
  });

  it('an in-flight chunk evicted before landing is released, not uploaded', async () => {
    const { stream, upload, evict, land } = harness(1);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    stream.update(2, [], [{ chunkRef: REFS[1]!.id, priority: 1 }]);
    await land(0);

    expect(upload).not.toHaveBeenCalled();
    expect(evict).not.toHaveBeenCalled();
    expect(stream.resident(REFS[0]!.id)).toBeNull();
  });
  it('evicting a parent first evicts its resident descendants, deepest first, freeing their slots', async () => {
    const { stream, fetchChunk, upload, evict, land } = harness(3);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    await land(0);
    stream.update(2, [REFS[0]!.id], [{ chunkRef: REFS[3]!.id, priority: 1 }]);
    await land(3);
    stream.update(3, [], [{ chunkRef: REFS[4]!.id, priority: 1 }]);
    await land(4);
    // [slot, id, parent id, the parent's slot its roots are written in]
    expect(
      upload.mock.calls.map(([slot, chunk, host]) => [slot, chunk.ref.id, chunk.parent, host]),
    ).toEqual([
      [0, REFS[0]!.id, null, null],
      [1, REFS[3]!.id, REFS[0]!.id, 0],
      [2, REFS[4]!.id, REFS[3]!.id, 1],
    ]);

    // Chunk 0, last touched at frame 2 before its child 3 was allocated, is the LRU: its
    // descendants go first, deepest first.
    stream.update(
      4,
      [],
      [
        { chunkRef: REFS[1]!.id, priority: 2 },
        { chunkRef: REFS[2]!.id, priority: 1 },
      ],
    );
    expect(evict.mock.calls).toEqual([
      [2, 1],
      [1, 0],
      [0, null],
    ]);
    expect([0, 3, 4].map((n) => stream.resident(REFS[n]!.id))).toEqual([null, null, null]);
    expect(fetchChunk.mock.calls.slice(3).map(([path]) => path)).toEqual([pathOf(1), pathOf(2)]);
  });

  it('a parent touched with its child outlives it in the LRU, so one free slot costs the child, not both', async () => {
    const { stream, evict, land } = harness(3);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    await land(0);
    stream.update(
      2,
      [REFS[0]!.id],
      [
        { chunkRef: REFS[3]!.id, priority: 2 },
        { chunkRef: REFS[1]!.id, priority: 1 },
      ],
    );
    await land(3);
    await land(1);
    // Walk order: chunk 1, then chunk 0 and the child 3 inside it.
    stream.update(3, [REFS[1]!.id, REFS[0]!.id, REFS[3]!.id], []);
    stream.update(4, [], [{ chunkRef: REFS[2]!.id, priority: 1 }]);

    expect(evict.mock.calls).toEqual([[1, 0]]);
    expect(stream.resident(REFS[0]!.id)).not.toBeNull();
    expect(stream.resident(REFS[3]!.id)).toBeNull();
  });

  it('drops a landing whose parent was evicted while it was in flight, and frees its slot', async () => {
    const { stream, fetchChunk, upload, land } = harness(2);
    stream.update(1, [], [{ chunkRef: REFS[0]!.id, priority: 1 }]);
    await land(0);
    stream.update(2, [REFS[0]!.id], [{ chunkRef: REFS[3]!.id, priority: 1 }]);
    stream.update(3, [], [{ chunkRef: REFS[1]!.id, priority: 1 }]); // recycles chunk 0's slot
    await land(3);

    expect(upload.mock.calls.map(([, chunk]) => chunk.ref.id)).toEqual([REFS[0]!.id]);
    expect(stream.resident(REFS[3]!.id)).toBeNull();
    stream.update(4, [REFS[1]!.id], [{ chunkRef: REFS[2]!.id, priority: 1 }]);
    expect(fetchChunk.mock.calls.at(-1)![0]).toBe(pathOf(2));
  });

  it('finds the resident chunk holding a record ordinal by its record base', async () => {
    const { stream, land } = harness(2);
    stream.update(1, [], [{ chunkRef: REFS[1]!.id, priority: 1 }]);
    await land(1);
    const { recordBase, records } = REFS[1]!;
    expect(stream.residentOfRecord(recordBase)?.ref.id).toBe(REFS[1]!.id);
    expect(stream.residentOfRecord(recordBase + records - 1)?.ref.id).toBe(REFS[1]!.id);
    expect(stream.residentOfRecord(recordBase + records)).toBeNull();
  });
});
