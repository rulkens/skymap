import type { ShowKey } from '../../../@types/animation/ShowKey';
import type { ContentPass } from '../../../@types/engine/frame/ContentPass';
import type { ContentPassDefinition } from '../../../@types/engine/frame/ContentPassDefinition';
import type { RendererRecord } from '../../../@types/rendering/RendererRecord';

/**
 * Identity at runtime. It types a row's `draw` and `drawPick` from the renderer records the
 * row's own `drawRenderers` and `pickRenderers` declare, then erases the record types so the
 * row sits in a plain `ContentPass[]`.
 */
export function defineContentPass<
  K extends ShowKey = ShowKey,
  D extends RendererRecord = RendererRecord,
  Pk extends RendererRecord = RendererRecord,
>(definition: ContentPassDefinition<K, D, Pk>): ContentPass<K> {
  return definition as unknown as ContentPass<K>;
}
