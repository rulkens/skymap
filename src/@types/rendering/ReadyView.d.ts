import type { LegacyRenderer } from './LegacyRenderer';
import type { Ready } from './Ready';
import type { Renderer } from './Renderer';
import type { RendererDef } from './RendererDef';

/** What a row receives for a declared renderer: `Ready`, or the LegacyRenderer itself (removed with the adapter). */
export type ReadyView<T extends Renderer | LegacyRenderer> =
  T extends Renderer<infer D extends RendererDef> ? Ready<D> : T;
