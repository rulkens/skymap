import type { FieldRebuilt } from './FieldRebuilt';
import type { FieldStageContext } from './FieldStageContext';
import type { GalaxyFieldStageName } from './GalaxyFieldStageName';

/** One row of the field's effect table. The runner owns the encoder and the submit; a row only records into it. Exception: `bake:starGrain` submits its own encoder, because its scratch is destroyed right after that submit. */
export type FieldStage = {
  readonly name: GalaxyFieldStageName;
  readonly phase: 'sync' | 'step';
  /**
   * Rows this one runs AFTER: the schedule's proof and its re-run edge, since their tokens are
   * prepended to this row's own key. Each must appear earlier in the table.
   */
  readonly after: readonly GalaxyFieldStageName[];
  /** Consumer liveness: false skips the row without recording its key, so it runs the moment a consumer appears. */
  readonly wanted?: (ctx: FieldStageContext) => boolean;
  /** The row's own inputs, element-wise `Object.is`. */
  readonly key: (ctx: FieldStageContext) => readonly unknown[];
  readonly run: (ctx: FieldStageContext, encoder: GPUCommandEncoder) => FieldRebuilt | void;
};
