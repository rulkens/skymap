import type { TraceViewSettings } from '../../../@types/trace/TraceViewSettings';

export const DEFAULT_VIEW_SETTINGS: TraceViewSettings = {
  curves: true,
  bands: true,
  auto: true,
  ellipses: true,
  disc: true,
  dust: false,
  coverage: false,
  faceOn: false,
  polar: true,
  dustOpacity: 0.6,
  wipe: 0,
  seamDeg: 0,
};
