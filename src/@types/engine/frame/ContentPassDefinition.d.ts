import type { FadeParam } from '../../animation/FadeParam';
import type { ShowKey } from '../../animation/ShowKey';
import type { ReadyRecord } from '../../rendering/ReadyRecord';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { ContentPass } from './ContentPass';
import type { FrameView } from './FrameView';
import type { PassState } from './PassState';
import type { SlabView } from './SlabView';

/**
 * A `ContentPass` as one row writes it: `D` and `Pk` are the renderer records its
 * `drawRenderers` and `pickRenderers` return, and type the `renderers` its `draw` and
 * `drawPick` receive (ready, non-null). `passDef` erases them to a `ContentPass`.
 */
export type ContentPassDefinition<
  K extends ShowKey,
  D extends RendererRecord,
  Pk extends RendererRecord,
> = Pick<ContentPass<K>, 'name' | 'enabled' | 'pickTarget' | 'pickEnabled' | 'fade' | 'samples'> & {
  drawRenderers(state: PassState, view: SlabView): D;
  draw(
    pass: GPURenderPassEncoder,
    view: SlabView,
    ctx: FrameView,
    state: PassState,
    renderers: ReadyRecord<D>,
    ...fade: FadeParam<K, ShowKey>
  ): void;
} & (
    | { readonly drawPick?: undefined; readonly pickRenderers?: undefined }
    | {
        drawPick(
          pass: GPURenderPassEncoder,
          view: SlabView,
          ctx: FrameView,
          state: PassState,
          renderers: ReadyRecord<Pk>,
          ...fade: FadeParam<K, ShowKey>
        ): void;
        pickRenderers(state: PassState, view: SlabView): Pk;
      }
  );
