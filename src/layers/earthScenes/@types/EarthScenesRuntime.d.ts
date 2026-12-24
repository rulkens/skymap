import type { StarPointRenderer } from '../../../services/gpu/renderers/starPoints/@types/StarPointRenderer';
import type { MeshBodiesSink } from '../../../@types/engine/layer/MeshBodiesSink';

/** The Layer's whole runtime. Non-null: `create` builds it before returning. */
export type EarthScenesRuntime = {
  /** The Layer's own glint instance, so core's glint batch never carries Søndermarken. */
  readonly glintRenderer: StarPointRenderer;
  /** Core's one mesh renderer, which this Layer's mesh slots commit to. */
  readonly meshBodies: MeshBodiesSink;
};
