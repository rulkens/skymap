import type { Vec2 } from '../../../../../packages/shared/src/@types/math/Vec2';

/** One band preview draw's inputs. */
export type BandPreviewFrame = {
  /** Backing-store pixels of the target drawn into. */
  readonly viewportPx: Vec2;
  /** The strip's width from the view's left edge, in those pixels. */
  readonly stripWidthPx: number;
  /** Those pixels per CSS pixel. */
  readonly pixelRatio: number;
  /** How many times the whole tile's size the strip is drawn at: it shows that share of the
   *  tile's length, and is that many times taller. */
  readonly zoom: number;
  /** Where along the tile the strip's left edge is, 0..1. */
  readonly pan: number;
  /** The stage picked in the debug panel, 0 the lines as seeded. */
  readonly stage: number;
  /** Whether to show instead the stage the march picks now, from `swing` and `activity`. */
  readonly follows: boolean;
  /** `BandMotion.swing`. */
  readonly swing: number;
  /** How disturbed the forecast says the oval is on the whole, 0..1 (`meanBandActivity`). */
  readonly activity: number;
};
