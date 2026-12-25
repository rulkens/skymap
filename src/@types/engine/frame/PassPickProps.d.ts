import type { FadeProp } from '../../animation/FadeProp';
import type { ShowKey } from '../../animation/ShowKey';
import type { ReadyRecord } from '../../rendering/ReadyRecord';
import type { RendererRecord } from '../../rendering/RendererRecord';
import type { FrameView } from './FrameView';
import type { PassState } from './PassState';
import type { SlabView } from './SlabView';

/** What `drawPick` receives; `R` is the record its `pickRenderers` returns, ready. */
export type PassPickProps<
  K extends ShowKey = ShowKey,
  R extends RendererRecord = RendererRecord,
> = {
  readonly pass: GPURenderPassEncoder;
  readonly view: SlabView;
  readonly ctx: FrameView;
  readonly state: PassState;
  readonly renderers: ReadyRecord<R>;
} & FadeProp<K>;
