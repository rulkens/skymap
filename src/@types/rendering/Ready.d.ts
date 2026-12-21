import type { PipelinesOf } from './PipelinesOf';
import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/**
 * What a draw receives once every spec is compiled: the renderer with `pipelines` holding the compiled GPU pipelines
 * under the keys its specs had.
 * Only `ready()` makes one, so a function that needs pipelines cannot be handed a bare `Renderer`.
 */
export type Ready<D extends RendererDef = RendererDef> = Omit<Renderer<D>, 'pipelines'> & {
  readonly pipelines: PipelinesOf<D['pipelines']>;
};
