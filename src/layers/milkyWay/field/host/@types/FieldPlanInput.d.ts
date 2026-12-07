import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';

/**
 * FieldPlanInput — what one frame's plan needs from its caller: every view
 * the frame draws, in the galaxy frame. `views[0]` is the anchor: the young
 * tier's disc fade is planned at its eye for every view. `direct` draws every
 * tier with its own splat pass and holds no cache; otherwise the direction
 * cache may build one step this frame, or serve.
 */
export type FieldPlanInput = { readonly views: readonly FieldView[] } & (
  | { readonly direct: true }
  | {
      readonly direct: false;
      /** The live targets; the plan reads their sizes only. */
      readonly targets: GalaxyFieldRenderTargets;
      /**
       * The largest exposure `encode` is given for any view this frame. The
       * faces' adaptive cut is sized for it: a larger one at `encode` shows
       * components cut too early.
       */
      readonly exposure: number;
      /** Model units; the workbench's slider. Absent, `FIELD_CACHE_EYE_TOLERANCE`. */
      readonly eyeTolerance?: number;
    }
);
