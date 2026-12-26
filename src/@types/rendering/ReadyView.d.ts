import type { Ready } from './Ready';
import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/** What a row receives for a declared renderer: its `Ready` view. */
export type ReadyView<T extends Renderer> =
  T extends Renderer<infer D extends RendererDef> ? Ready<D> : never;
