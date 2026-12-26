import type { VolumeFieldRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeFieldRenderer';
import type { VolumeLevelsRenderer } from '../../../services/gpu/renderers/volumeField/@types/VolumeLevelsRenderer';
import type { VolumeFieldLiveness } from '../../rendering/VolumeFieldLiveness';
import type { VolumeFieldDrawInputs } from '../../rendering/VolumeFieldDrawInputs';
import type { FadeParam } from '../../animation/FadeParam';
import type { ShowKey } from '../../animation/ShowKey';
import type { PassState } from './PassState';
import type { FrameView } from './FrameView';

// `K` and `fade` forward to the produced `ContentPass<K>`: `liveness` gets its handed value.
/**
 * per-subsystem input to `createScalarVolumePass`: the
 * fields today's scalar-volume raymarch varies on (name, which offscreen it
 * draws into, its renderer instance, the shared liveness gate, its per-view
 * march inputs). Twin of
 * `UpsamplePassRow`, one stage earlier in the producer/consumer pair.
 */
export type ScalarVolumePassRow<Id extends string, K extends ShowKey = ShowKey> = {
  /** Stable identifier, forwarded verbatim to the produced `ContentPass.name`. */
  readonly name: string;
  /** `RenderTargetSpec.id` this raymarch draws into; its `sizeOf` is the viewport. */
  readonly targetId: string;
  readonly renderer: VolumeFieldRenderer;
  /** The LEVELS debug twins; a row without them has no LEVELS view, so `levelsWanted` goes with it. */
  readonly levels?: VolumeLevelsRenderer;
  /** `null` = nothing to march this frame. */
  liveness(
    state: PassState,
    ctx: FrameView,
    ...fade: FadeParam<K, ShowKey>
  ): VolumeFieldLiveness<Id> | null;
  /** Whether any field draws the LEVELS debug view: its pipelines are declared only then. Required with `levels`. */
  levelsWanted?(state: PassState): boolean;
  /** This view's march inputs, read once per draw. */
  inputs(state: PassState, ctx: FrameView): VolumeFieldDrawInputs;
} & ([ShowKey] extends [K] ? { readonly fade?: K } : { readonly fade: K });
