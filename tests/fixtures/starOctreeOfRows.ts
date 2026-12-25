/**
 * starOctreeOfRows — a hand-written v2 star `Octree` (no chunks, origin 0, 9-bit grid) from
 * explicit node rows, for tests that need a shape rather than a bake. Rows are
 * `[level, morton, childMask, firstRecord, ownCount, blobCount]` in (level, morton) order.
 * `stars` fill the records from 0; a record past them is a zeroed placeholder (a blob).
 */
import type { Octree } from '../../src/@types/octree/Octree';
import type { OctreeNodeTable } from '../../src/@types/octree/OctreeNodeTable';
import { NO_CHUNK_REF, OFFSET_FRACTION_LEVELS } from '../../src/data/octree/octreeFormat';
import { STAR_COLUMN_SCHEMA } from '../../src/data/octree/starOctreeFamily';
import type { StarColumns } from '../../src/layers/starCatalog/survey/@types/StarColumns';

export type StarRow = readonly [
  level: number,
  morton: number,
  childMask: number,
  firstRecord: number,
  ownCount: number,
  blobCount: number,
];

export type FixtureStar = {
  /** Position as a fraction of the node's box, each axis in [0, 1). */
  frac: readonly [number, number, number];
  absMag: number;
  colourIndex: number;
};

export function starOctreeOfRows(
  rows: readonly StarRow[],
  opts: {
    cellEdge: number;
    recordCount: number;
    totalRecords: number;
    stars?: readonly FixtureStar[];
  },
): Octree<StarColumns> {
  const col = (k: number) => rows.map((r) => r[k]!);
  const nodes: OctreeNodeTable = {
    count: rows.length,
    level: Uint8Array.from(col(0)),
    morton: Uint32Array.from(col(1)),
    childMask: Uint8Array.from(col(2)),
    firstRecord: Uint32Array.from(col(3)),
    ownCount: Uint32Array.from(col(4)),
    blobCount: Uint32Array.from(col(5)),
    chunkRef: new Uint32Array(rows.length).fill(NO_CHUNK_REF),
  };
  const count = opts.totalRecords;
  const records: StarColumns = {
    count,
    offset: new Uint16Array(count * 3),
    absMag: new Float32Array(count),
    colourIndex: new Float32Array(count),
  };
  (opts.stars ?? []).forEach((s, i) => {
    s.frac.forEach((f, axis) => (records.offset[3 * i + axis] = f * OFFSET_FRACTION_LEVELS));
    records.absMag[i] = s.absMag;
    records.colourIndex[i] = s.colourIndex;
  });
  return {
    grid: { bits: 9, origin: [0, 0, 0], cellEdge: opts.cellEdge },
    family: 'star',
    recordCount: opts.recordCount,
    columns: STAR_COLUMN_SCHEMA,
    nodes,
    records,
    chunks: [],
    chunkCount: 0,
    chunkCapacity: 0,
    chunkNodeCap: 0,
  };
}
