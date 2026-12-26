import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, it } from 'vitest';

import { decodeOctreeIndex } from '../../../src/data/octree/decodeOctreeIndex';
import { initialState } from '../../../src/layers/starCatalog/state/starCatalogs/initialState';
import { starOctreeFixturePath } from '../../helpers/octree/starOctreeFixturePath';

it("the star fixture's stratify threshold is the app's refine threshold", () => {
  const bytes = readFileSync(join(starOctreeFixturePath('chunked'), 'stars.bin'));
  const { header } = decodeOctreeIndex(new Uint8Array(bytes).buffer);
  expect(header.stratify.thr).toBe(initialState.refineThreshold);
});
