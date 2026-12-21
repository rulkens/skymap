/**
 * bloomRenderer — the dual-filter bloom pyramid's always-on stages: bright prefilter, Karis
 * downsample, additive tent upsample and the strength-scaled fold. One 256 B-slotted uniform
 * buffer (`BLOOM_SLOTS`) serves every draw. The film look's streak and veil are
 * `bloomFilmRenderer`, so a look without them compiles none of their pipelines.
 */

import type { BloomRenderer } from '../../../../../@types/rendering/BloomRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { BLOOM_SAMPLER } from '../data/bloomSampler.constants';
import { BLOOM_SLOT_BYTES } from '../data/bloomSlotBytes.constants';
import { BLOOM_SLOTS } from '../data/bloomUniformSlots.constants';
import { bloomPipeline } from './pipelines/bloomPipeline';

export function createBloomRenderer(device: GPUDevice, opts: TargetFormatOptions): BloomRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'bloom',
      specs: {
        bright: bloomPipeline({ ...opts, stage: 'bright' }),
        downsample: bloomPipeline({ ...opts, stage: 'downsample' }),
        upsample: bloomPipeline({ ...opts, stage: 'upsample' }),
        fold: bloomPipeline({ ...opts, stage: 'fold' }),
      },
      resources: {
        uniforms: uniformBuffer('bloom-uniform', BLOOM_SLOTS.count * BLOOM_SLOT_BYTES),
        sampler: BLOOM_SAMPLER,
      },
    }),
  );
}
