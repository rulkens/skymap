import type { ShowKey } from '../../../@types/animation/ShowKey';
import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { ContentPassDefinition } from '../../../@types/engine/frame/ContentPassDefinition';
import type { RendererRecord } from '../../../@types/rendering/RendererRecord';

/**
 * Identity at runtime. It types a row's `draw` and `drawPick` from the renderer records the
 * row's own `drawRenderers` and `pickRenderers` declare, and `sampled` from its `samples`,
 * then erases those types so the row sits in a plain `ContentPass[]`.
 */
export function passDef<
  K extends ShowKey = ShowKey,
  D extends RendererRecord = RendererRecord,
  Pk extends RendererRecord = RendererRecord,
  const S extends readonly string[] = readonly [],
>(definition: ContentPassDefinition<K, D, Pk, S>): ContentPass<K> {
  return definition as unknown as ContentPass<K>;
}
