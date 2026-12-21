import type { PipelinesOf } from './PipelinesOf';
import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/**
 * What a draw receives once every spec is compiled: the renderer plus its compiled pipelines.
 * Only `ready()` makes one, so a function that needs pipelines cannot be handed a bare `Renderer`.
 */
export type Ready<D extends RendererDef = RendererDef> = Renderer<D> & {
  readonly pipelines: PipelinesOf<D['specs']>;
};
