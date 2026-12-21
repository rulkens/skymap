import type { SamplerSpec } from '../../../@types/rendering/resources/SamplerSpec';

/**
 * A sampler as data; materialises to one `GPUSampler`. Declare it once as a module const and share
 * it: `sampler()` dedupes per spec object and device. Never changes after creation.
 */

export function samplerSpec(label: string, descriptor: SamplerSpec['descriptor']): SamplerSpec {
  return { kind: 'sampler', label, descriptor };
}
