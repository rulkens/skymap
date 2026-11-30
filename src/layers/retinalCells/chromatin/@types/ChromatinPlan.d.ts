import type { ChromatinDraw } from './ChromatinDraw';

/** One frame's chromatin (`planChromatinDraw`): the tiles it draws, by slot, the entries the draws
 * read (a chunk entry packs slot and chunk, a whole-tile entry is the slot alone), and the draws.
 * `emptyUmOfSlot`: how much of the sight line to each of the tile's eight corners holds no
 * chromatin, µm (`emptyAtTileCorners`), so the shader takes an item's depth in chromatin as its
 * distance less that, interpolated at the item. `nearDraw`: the
 * chunks within CHROMATIN_MESH_FAR_NM again, every item, for the nucleosome meshes. */
export type ChromatinPlan = {
  readonly tileOfSlot: readonly number[];
  readonly emptyUmOfSlot: readonly (readonly number[])[];
  readonly entries: Uint32Array;
  readonly draws: readonly ChromatinDraw[];
  readonly nearDraw: ChromatinDraw | null;
};
