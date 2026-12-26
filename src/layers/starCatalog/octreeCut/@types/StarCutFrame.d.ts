import type { StarCutInputs } from './StarCutInputs';

/**
 * The frame's one cut: set by the Layer's planner, encoded by the `star-cut` row, read by every
 * draw and the pick draw. `recut` false keeps the last cut's lists and fades and moves only the
 * eye the draws rebuild positions about. `captured` is set once a sky capture has submitted this
 * frame's capture cut, so its six faces share one.
 */
export type StarCutFrame = {
  inputs: StarCutInputs | null;
  recut: boolean;
  captured: boolean;
};
