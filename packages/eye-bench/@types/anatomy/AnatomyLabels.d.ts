import type { ScreenRectPx } from '../../../../src/@types/rendering/ScreenRectPx';
import type { CellAssetId } from '../../../../src/layers/retinalCells/chain/@types/CellAssetId';
import type { CellLabelSet } from './CellLabelSet';
import type { CellLabelView } from './CellLabelView';
import type { EyeLabelView } from './EyeLabelView';

/** The anatomy labels' host: the eye's parts and the cells', laid out together on the CPU each
 * frame and drawn into the present pass. */
export type AnatomyLabels = {
  /** Lays out and uploads this frame's labels on a canvas of the given size: the eye's parts when
   * `eye` is given, a cell file's when `cells` is and its set has arrived (`setCell`). */
  readonly update: (
    eye: EyeLabelView | null,
    cells: CellLabelView | null,
    canvas: {
      readonly width: number;
      readonly height: number;
      readonly pxScale: number;
      /** What the panel leaves of the canvas: no label, leader or dot is laid out past it. */
      readonly freePx: ScreenRectPx;
    },
    nowMs: number,
  ) => void;
  /** A cell file's labels once it has loaded (`buildCellLabelSet`). */
  readonly setCell: (asset: CellAssetId, set: CellLabelSet) => void;
  readonly draw: (pass: GPURenderPassEncoder) => void;
};
