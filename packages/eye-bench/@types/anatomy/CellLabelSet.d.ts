import type { AffineRows } from '../../../../src/layers/retinalCells/chain/@types/AffineRows';
import type { BoundingSphere } from '../mesh/BoundingSphere';
import type { CellAnchor } from './CellAnchor';
import type { CellBody } from './CellBody';
import type { CellOccluder } from './CellOccluder';

/** One loaded cell file's labels as built at load (`buildCellLabelSet`), in its own µm. */
export type CellLabelSet = {
  /** Per row of CELL_LABELS, its candidates; empty where the file lacks the parts. */
  readonly anchors: readonly (readonly CellAnchor[])[];
  /** Per row, the body of the cell it is a part of (`CellLabel.bodyOf`), µm; null for a cell's own name. */
  readonly bodies: readonly (BoundingSphere | null)[];
  readonly occluders: readonly CellOccluder[];
  /** Each cell's body the labels wait on (the ganglion's membrane, the bipolar cell, the cone
   * proper), once each: where the eye has no outline on screen, the layout keeps text off them. */
  readonly cellBodies: readonly CellBody[];
  /** The file's µm into the frame it is lit and cut in (`CellAsset.placement`); null where one. */
  readonly placement: AffineRows | null;
  /** For a file placed in the eye, the pigment epithelium's distance from the eye centre, mm: a
   * camera farther out is under that floor, which the retina's window never opens. */
  readonly floorRadiusMm: number | null;
};
