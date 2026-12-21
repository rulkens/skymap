import type { Octree } from '../../../../@types/octree/Octree';
import { storageBuffer } from '../../../../services/gpu/resources/storageBuffer';
import { uniformBuffer } from '../../../../services/gpu/resources/uniformBuffer';
import {
  CUT_DRAWS_WORDS,
  CUT_HIST_WORDS,
  CUT_UNIFORM_BYTES,
  OPACITY_CHANNELS,
  WORD_BYTES,
  initialCutDraws,
  leafListCapacity,
} from '../../../../services/gpu/octree/octreeCutLayout';
import type { StarCutRecord } from '../@types/StarCutRecord';
import { starCutPoolRows } from './starCutPoolRows';

const bytes = (words: number) => Math.max(1, words) * WORD_BYTES;

/** One cut's buffers, sized to the octree's worst case at `slots` chunk slots. */
export function starCutRecord(
  octree: Octree<{ readonly count: number }>,
  slots: number,
): StarCutRecord {
  const rows = starCutPoolRows(octree, slots);
  return {
    opacity: storageBuffer(bytes(rows * OPACITY_CHANNELS)),
    leafList: storageBuffer(bytes(leafListCapacity(octree, slots))),
    aggList: storageBuffer(bytes(rows)),
    draws: storageBuffer(bytes(CUT_DRAWS_WORDS), { indirect: true, initial: initialCutDraws() }),
    hist: storageBuffer(bytes(CUT_HIST_WORDS)),
    uniforms: uniformBuffer(CUT_UNIFORM_BYTES),
  };
}
