/** The settings clusters core owns. Shrinks as clusters move out to Layers. */

import { bloomSlice } from './core/bloomSlice';
import { cameraControlsSlice } from './core/cameraControlsSlice';
import { debugSlice } from './core/debugSlice';
import { extinctionSlice } from './core/extinctionSlice';
import { filmSlice } from './core/filmSlice';
import { focusMovesSlice } from './core/focusMovesSlice';
import { hdrSlice } from './core/hdrSlice';
import { labelsSlice } from './core/labelsSlice';
import { orientationSlice } from './core/orientationSlice';
import { pickingSlice } from './core/pickingSlice';
import { timelineSlice } from './core/timelineSlice';
import { tonemapSlice } from './core/tonemapSlice';

export const CORE_SETTINGS_SLICES = [
  orientationSlice,
  cameraControlsSlice,
  focusMovesSlice,
  tonemapSlice,
  hdrSlice,
  bloomSlice,
  filmSlice,
  extinctionSlice,
  labelsSlice,
  pickingSlice,
  debugSlice,
  timelineSlice,
] as const;
