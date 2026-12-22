import type { FadeProp } from '../../animation/FadeProp';
import type { ShowKey } from '../../animation/ShowKey';
import type { FrameView } from './FrameView';
import type { PassState } from './PassState';
import type { SlabView } from './SlabView';

/** What `enabled` and `pickEnabled` read: a gate runs before there is an encoder or a ready renderer. */
export type PassGateProps<K extends ShowKey = ShowKey> = {
  readonly state: PassState;
  readonly ctx: FrameView;
  readonly view: SlabView;
} & FadeProp<K>;
