import type { ReadyView } from './ReadyView';
import type { RendererRecord } from './RendererRecord';

/** What a row's function receives: the declared record with every renderer ready and non-null. */
export type ReadyRecord<D extends RendererRecord> = {
  readonly [K in keyof D]-?: ReadyView<NonNullable<D[K]>>;
};
