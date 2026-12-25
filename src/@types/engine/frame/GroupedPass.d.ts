import type { ReadyRecord } from '../../rendering/ReadyRecord';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { ContentPass } from './ContentPass';
import type { PassDrawProps } from './PassDrawProps';

/** A pass a render step will draw, with what the executor resolved for it alone. */
export type GroupedPass = {
  readonly contentPass: ContentPass;
  /** Its declared renderers, ready. */
  readonly renderers: ReadyRecord<RendererRecord>;
  readonly sampled: PassDrawProps['sampled'];
};
