import type { ChromatinDraw } from './ChromatinDraw';

/** One frame's chromatin (`planChromatinDraw`): the tiles it draws, by slot, the entries the draws
 * read (a chunk entry packs slot and chunk, a whole-tile entry is the slot alone), and the draws. */
export type ChromatinPlan = {
  readonly tileOfSlot: readonly number[];
  readonly entries: Uint32Array;
  readonly draws: readonly ChromatinDraw[];
};
