import { samplerSpec } from '../../../../resources/samplerSpec';

// The film variant's aberration and softness taps land between texels. Every variant binds it:
// one layout, and an unused binding costs nothing.
export const COMPOSITOR_LINEAR_SAMPLER = samplerSpec('compositor-linear-sampler', {
  magFilter: 'linear',
  minFilter: 'linear',
});
