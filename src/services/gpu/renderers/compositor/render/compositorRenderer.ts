/**
 * compositorRenderer — the single 'merge one offscreen texture into a target' primitive, one
 * renderer per (blend, dst format, film) variant. Only the variants the frame needs are
 * created, and each compiles when its step first asks. Its WGSL tone curves have JS twins in
 * `tests/helpers/tonemap/jsToneCurves.ts`: change one, change the other.
 */

import type { CompositorOptions } from '../../../../../@types/rendering/CompositorOptions';
import type { CompositorRenderer } from '../../../../../@types/rendering/CompositorRenderer';
import COMPOSITOR from '../../../shaders/compositor/fragment.wesl?static';
import { createRenderer } from '../../../createRenderer';
import { rendererDef } from '../../../rendererDef';
import { uniformBuffer } from '../../../resources/uniformBuffer';
import { COMPOSITOR_LINEAR_SAMPLER } from '../data/compositorLinearSampler.constants';
import { COMPOSITOR_NEAREST_SAMPLER } from '../data/compositorNearestSampler.constants';
import { compositorPipeline } from './pipelines/compositorPipeline';

export function createCompositorRenderer(
  device: GPUDevice,
  opts: CompositorOptions,
): CompositorRenderer {
  return createRenderer(
    device,
    rendererDef({
      label: `compositor-${opts.blend}-${opts.film ? 'film' : 'plain'}`,
      specs: { composite: compositorPipeline(opts) },
      resources: {
        uniforms: uniformBuffer(
          'compositor-uniform',
          COMPOSITOR.structs.CompositorUniforms.uniform.size,
        ),
        nearest: COMPOSITOR_NEAREST_SAMPLER,
        linear: COMPOSITOR_LINEAR_SAMPLER,
      },
    }),
  );
}
