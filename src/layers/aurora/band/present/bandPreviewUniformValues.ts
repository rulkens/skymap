import type { AuroraBand } from '../@types/AuroraBand';
import type { BandPreviewFrame } from '../@types/BandPreviewFrame';
import type { BandPreviewUniformValues } from '../@types/BandPreviewUniformValues';
import { BAND_CELL_KM } from '../data/auroraBand.constants';
import { vortexRows } from '../utils/vortexRows';

/** One preview draw's `Preview`, from the band shown and the frame. */
export function bandPreviewUniformValues(
  band: AuroraBand,
  frame: BandPreviewFrame,
): BandPreviewUniformValues {
  return {
    viewportPx: frame.viewportPx,
    size: [band.size[0], band.size[1]],
    stageCount: band.size[2],
    pickedStage: frame.stage,
    follows: frame.follows ? 1 : 0,
    swing: frame.swing,
    activity: frame.activity,
    cellKm: BAND_CELL_KM,
    stripWidthPx: frame.stripWidthPx,
    pixelRatio: frame.pixelRatio,
    vortexCount: band.vortices.length / 4,
    pointCount: band.pointCount,
    zoom: frame.zoom,
    pan: frame.pan,
    vortices: vortexRows(band.vortices),
  };
}
