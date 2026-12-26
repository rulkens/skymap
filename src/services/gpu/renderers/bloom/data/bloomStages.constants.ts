import BRIGHT_FRAGMENT from '../../../shaders/bloom/brightFragment.wesl?static';
import DOWNSAMPLE_FRAGMENT from '../../../shaders/bloom/downsampleFragment.wesl?static';
import UPSAMPLE_FRAGMENT from '../../../shaders/bloom/upsampleFragment.wesl?static';
import FOLD_FRAGMENT from '../../../shaders/bloom/foldFragment.wesl?static';
import STREAK_FRAGMENT from '../../../shaders/bloom/streakFragment.wesl?static';
import VEIL_FRAGMENT from '../../../shaders/bloom/veilFragment.wesl?static';
import type { ShaderSource } from '../../../../../../packages/shared/src/@types/rendering/pipelines/ShaderSource';
import type { BloomStage } from '../../../../../@types/rendering/BloomStage';
import { ADDITIVE_BLEND } from '../../../lib/blendStates';
import { REVERSE_SUBTRACT_BLEND } from './reverseSubtractBlend.constants';

/**
 * Each stage's fragment and blend. Upsample and the folds add into their target, band's coarse
 * draw subtracts; every other stage is its target's sole producer and overwrites it.
 */
export const BLOOM_STAGES: Record<
  BloomStage,
  { readonly fragment: ShaderSource; readonly blend?: GPUBlendState }
> = {
  bright: { fragment: BRIGHT_FRAGMENT },
  downsample: { fragment: DOWNSAMPLE_FRAGMENT },
  upsample: { fragment: UPSAMPLE_FRAGMENT, blend: ADDITIVE_BLEND },
  fold: { fragment: FOLD_FRAGMENT, blend: ADDITIVE_BLEND },
  band: { fragment: UPSAMPLE_FRAGMENT, blend: REVERSE_SUBTRACT_BLEND },
  streak: { fragment: STREAK_FRAGMENT },
  veil: { fragment: VEIL_FRAGMENT },
};
