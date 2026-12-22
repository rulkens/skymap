import type { ShowKey } from '../../animation/ShowKey';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { PassPickProps } from './PassPickProps';

/** What `draw` receives; `R` is the record its `drawRenderers` returns, ready. */
export type PassDrawProps<
  K extends ShowKey = ShowKey,
  R extends RendererRecord = RendererRecord,
> = PassPickProps<K, R>;
