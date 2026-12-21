import type { LegacyRenderer } from './LegacyRenderer';
import type { PipelinesOf } from './PipelinesOf';
import type { Renderer } from './Renderer';

/**
 * What a draw receives once every spec is compiled: the renderer plus its compiled pipelines.
 * A LegacyRenderer is its own ready view (temporary, removed with the adapter in phase 3).
 */
export type Ready<T extends Renderer | LegacyRenderer> =
  T extends Renderer<infer S, unknown> ? T & { readonly pipelines: PipelinesOf<S> } : T;
