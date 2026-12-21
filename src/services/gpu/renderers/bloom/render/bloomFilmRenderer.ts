/**
 * bloomFilmRenderer — the film look's anamorphic streak (a band-pass seed, then three smear
 * iterations) and veiling glare (a separable Gaussian). Asked for only while the look turns
 * one of them on. `copy` is the fold pipeline, which seeds the band by adding the fine level
 * onto a cleared target.
 */

import type { BloomFilmRenderer } from '../../../../../@types/rendering/BloomFilmRenderer';
import type { TargetFormatOptions } from '../../../../../@types/rendering/TargetFormatOptions';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { BLOOM_SAMPLER } from '../data/bloomSampler.constants';
import { BLOOM_SLOT_BYTES } from '../data/bloomSlotBytes.constants';
import { BLOOM_FILM_SLOTS } from '../data/bloomFilmUniformSlots.constants';
import { bloomPipeline } from './pipelines/bloomPipeline';

export function createBloomFilmRenderer(
  device: GPUDevice,
  opts: TargetFormatOptions,
): BloomFilmRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: 'bloomFilm',
      specs: {
        copy: bloomPipeline({ ...opts, stage: 'fold' }),
        band: bloomPipeline({ ...opts, stage: 'band' }),
        streak: bloomPipeline({ ...opts, stage: 'streak' }),
        veil: bloomPipeline({ ...opts, stage: 'veil' }),
      },
      resources: {
        uniforms: uniformBuffer('bloomFilm-uniform', BLOOM_FILM_SLOTS.count * BLOOM_SLOT_BYTES),
        sampler: BLOOM_SAMPLER,
      },
    }),
  );
}
