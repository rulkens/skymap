import type { FieldView } from '../../@types/FieldView';
import type { GalaxyFieldRenderTargets } from '../../@types/GalaxyFieldRenderTargets';
import type { Vec3 } from '../../../../../../packages/shared/src/@types/math/Vec3';

/**
 * FieldPlanInput — what one frame's plan needs from its caller. `direct`
 * draws every tier with its own splat pass and holds no cache; otherwise the
 * direction cache may build one face step this frame, or serve.
 */
export type FieldPlanInput = {
  /** The anchor view's eye, galaxy frame: the young tier's disc fade is planned there for every view. */
  readonly eye: Readonly<Vec3>;
} & (
  | { readonly direct: true }
  | {
      readonly direct: false;
      /** Every view the frame draws, in the galaxy frame. */
      readonly views: readonly FieldView[];
      /** The live targets; the plan reads their sizes only. */
      readonly targets: GalaxyFieldRenderTargets;
      /** Model units; the workbench's slider. Absent, `FIELD_CACHE_EYE_TOLERANCE`. */
      readonly eyeTolerance?: number;
    }
);
