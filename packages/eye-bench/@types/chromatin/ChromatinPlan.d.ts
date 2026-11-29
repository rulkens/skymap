import type { ChromatinDraw } from './ChromatinDraw';

/** One frame's chromatin (`planChromatinDraw`): the tiles it draws, by slot, the entries the draws
 * read (a chunk entry packs slot and chunk, a whole-tile entry is the slot alone), and the draws.
 * `emptyUmOfSlot`: how much of the sight line to the tile's nearest point holds no chromatin, µm,
 * so the shader takes an item's depth in chromatin as its distance less that. `nearDraw`: the
 * chunks within CHROMATIN_MESH_NM's far end again, every item, for the nucleosome meshes. */
export type ChromatinPlan = {
  readonly tileOfSlot: readonly number[];
  readonly emptyUmOfSlot: readonly number[];
  readonly entries: Uint32Array;
  readonly draws: readonly ChromatinDraw[];
  readonly nearDraw: ChromatinDraw | null;
};
