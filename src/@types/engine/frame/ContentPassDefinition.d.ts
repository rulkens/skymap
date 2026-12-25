import type { ShowKey } from '../../animation/ShowKey';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { ContentPass } from './ContentPass';
import type { PassDrawProps } from './PassDrawProps';
import type { PassPickProps } from './PassPickProps';
import type { PassState } from './PassState';

/**
 * A `ContentPass` as one row writes it: `D` and `Pk` are the renderer records its
 * `drawRenderers` and `pickRenderers` return, and type the `renderers` its `draw` and
 * `drawPick` receive (ready, non-null). `passDef` erases them to a `ContentPass`.
 */
export type ContentPassDefinition<
  K extends ShowKey,
  D extends RendererRecord,
  Pk extends RendererRecord,
  S extends readonly string[] = readonly [],
> = Pick<ContentPass<K>, 'name' | 'enabled' | 'pickTarget' | 'pickEnabled' | 'fade'> & {
  /** `ContentPass.samples`, kept literal so it names the keys of `draw`'s `sampled`. */
  readonly samples?: S;
  drawRenderers(state: PassState): D;
  draw(props: PassDrawProps<K, D, S[number]>): void;
} & (
    | { readonly drawPick?: undefined; readonly pickRenderers?: undefined }
    | {
        drawPick(props: PassPickProps<K, Pk>): void;
        pickRenderers(state: PassState): Pk;
      }
  );
