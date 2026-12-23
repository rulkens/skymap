import type { ShowKey } from '../../animation/ShowKey';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { PassPickProps } from './PassPickProps';
import type { SampledDepth } from './SampledDepth';

/** What `draw` receives; `R` is the record its `drawRenderers` returns, ready. */
export type PassDrawProps<
  K extends ShowKey = ShowKey,
  R extends RendererRecord = RendererRecord,
  S extends string = string,
> = PassPickProps<K, R> & {
  /** The depth this step's frame-order line samples, `null` on a step that samples none. */
  readonly sampledDepth: SampledDepth | null;
  /** Each row this pass declares in `samples`: its colour view, or `null` unless an earlier step of THIS view wrote it this frame. */
  readonly sampled: { readonly [Row in S]: GPUTextureView | null };
};
