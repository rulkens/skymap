import type { ShowKey } from '../../../@types/animation/ShowKey';
import type { ContentCompute } from '../../../@types/engine/frame/ContentCompute';
import type { ContentComputeDefinition } from '../../../@types/engine/frame/ContentComputeDefinition';
import type { RendererRecord } from '../../../@types/rendering/RendererRecord';

/** `defineContentPass`'s twin: types `encode`'s `renderers` from the row's `encodeRenderers`. */
export function defineContentCompute<
  K extends ShowKey = ShowKey,
  E extends RendererRecord = RendererRecord,
>(definition: ContentComputeDefinition<K, E>): ContentCompute<K> {
  return definition as unknown as ContentCompute<K>;
}
