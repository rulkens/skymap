import type { SamplerSpec } from '../../../@types/rendering/resources/SamplerSpec';

/** Declare the spec once as a module const and share it: `sampler()` dedupes per spec object. */
export function samplerSpec(label: string, descriptor: SamplerSpec['descriptor']): SamplerSpec {
  return { kind: 'sampler', label, descriptor };
}
