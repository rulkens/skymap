import type { FadeParam } from '../../animation/FadeParam';
import type { ShowKey } from '../../animation/ShowKey';
import type { ClaimTimestampWrites } from '../../gpu/timing/ClaimTimestampWrites';
import type { ReadyRecord } from '../../rendering/ReadyRecord';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { ContentCompute } from './ContentCompute';
import type { FrameView } from './FrameView';
import type { PassState } from './PassState';

/** A `ContentCompute` as one row writes it: `E` is its `encodeRenderers` record and types `encode`'s `renderers`. */
export type ContentComputeDefinition<K extends ShowKey, E extends RendererRecord> = Pick<
  ContentCompute<K>,
  'name' | 'scope' | 'fade'
> & {
  encodeRenderers(state: PassState): E;
  encode(
    encoder: GPUCommandEncoder,
    ctx: FrameView,
    state: PassState,
    claimTimestampWrites: ClaimTimestampWrites,
    renderers: ReadyRecord<E>,
    ...fade: FadeParam<K, ShowKey>
  ): void;
};
