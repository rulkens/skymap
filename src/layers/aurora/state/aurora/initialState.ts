import type { AuroraSettings } from '../../@types/AuroraSettings';
import { BAND_FRAMES } from '../../band/data/auroraBand.constants';
import { BAND_BAKE_DEFAULTS } from '../../band/data/bandBakeParams.constants';
import { SHEET_LIGHT_DEFAULTS } from '../../curtains/data/sheetLight.constants';

export const initialState: AuroraSettings = {
  enabled: true,
  debugView: 'final',
  band: BAND_BAKE_DEFAULTS,
  sheet: SHEET_LIGHT_DEFAULTS,
  previewStage: BAND_FRAMES - 1,
  previewFollows: false,
  previewZoom: 1,
  previewPan: 0,
};
