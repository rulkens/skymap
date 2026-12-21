import type { BandBakeParams } from '../band/@types/BandBakeParams';
import type { SheetLight } from '../curtains/@types/SheetLight';
import type { AuroraDebugView } from './AuroraDebugView';

/** AuroraSettings — the aurora Layer's switch, the debug view its march draws, the band
 *  bake's parameters as the debug panel has tuned them, and what the Fluid view's strip shows. */
export type AuroraSettings = {
  enabled: boolean;
  debugView: AuroraDebugView;
  band: BandBakeParams;
  sheet: SheetLight;
  /** 0 (the lines as seeded) .. BAND_FRAMES - 1. */
  previewStage: number;
  /** Show the stage the march picks at this instant instead of `previewStage`. */
  previewFollows: boolean;
  /** The Fluid view's strip: how many times the whole tile's size it is drawn at, and where
   *  along the tile (0..1) it starts. */
  previewZoom: number;
  previewPan: number;
};
