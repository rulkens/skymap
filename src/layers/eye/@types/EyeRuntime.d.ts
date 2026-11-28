import type { BodyGlintRenderer } from '../../../@types/rendering/BodyGlintRenderer';
import type { MeshBodiesSink } from '../../../@types/engine/layer/MeshBodiesSink';

/** The Layer's whole runtime. Non-null: `create` builds it before returning. */
export type EyeRuntime = {
  /** The Layer's own glint instance, so core's glint batch never carries the eye. */
  readonly glintRenderer: BodyGlintRenderer;
  /** Core's one mesh renderer, which the eye's mesh slot commits to. */
  readonly meshBodies: MeshBodiesSink;
};
