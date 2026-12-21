import type { Ready } from './Ready';
import type { RendererRecord } from './RendererRecord';

/** What a row's function receives: the declared record with every renderer ready and non-null. */
export type ReadyRecord<D extends RendererRecord> = {
  readonly [K in keyof D]-?: Ready<NonNullable<D[K]>>;
};
