/**
 * TS↔WESL parity for the sort group size (agentSort/key.wesl) and constants.wesl's decay tile:
 * a smaller host constant leaves rows or voxels unprocessed, silently. (Bind-group slots are
 * generated from the shaders, so there is nothing to mirror there.)
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { DECAY_TILE } from '../../../src/sim/decayTile.constant';
import { AGENT_SORT_GROUP_SIZE } from '../../../src/sim/sort/agentSortGroupSize.constant';

describe('agent sort group size parity (agentSort/key.wesl ↔ agentSortGroupSize.constant.ts)', () => {
  it("AGENT_SORT_GROUP_SIZE matches key.wesl's SORT_GROUP_SIZE", () => {
    const key = readFileSync(
      join(process.cwd(), 'src/services/gpu/shaders/mcpm/agentSort/key.wesl'),
      'utf-8',
    );
    expect(/const\s+SORT_GROUP_SIZE\s*:\s*u32\s*=\s*(\d+)u\s*;/.exec(key)?.[1]).toBe(
      String(AGENT_SORT_GROUP_SIZE),
    );
  });
});

describe('DECAY_TILE parity (constants.wesl ↔ decayTile.constant.ts)', () => {
  it('DECAY_TILE_X/Y and DECAY_Z_CHUNK equal DECAY_TILE', () => {
    const text = readFileSync(
      join(process.cwd(), 'src/services/gpu/shaders/mcpm/constants.wesl'),
      'utf-8',
    );
    const tileOf = (name: string) =>
      Number(new RegExp(`const\\s+${name}\\s*:\\s*u32\\s*=\\s*(\\d+)u\\s*;`).exec(text)?.[1]);
    expect(['DECAY_TILE_X', 'DECAY_TILE_Y', 'DECAY_Z_CHUNK'].map(tileOf)).toEqual(DECAY_TILE);
  });
});
