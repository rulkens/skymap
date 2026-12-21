import type { StructLayout } from '../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { ATMOSPHERE_UNIFORMS_LAYOUT } from '../data/atmosphereStructLayouts.constants';

/** What `AtmosphereUniforms` (the shell and aerial-perspective shaders' per-frame block) is written from. */
export type AtmosphereUniformValues =
  typeof ATMOSPHERE_UNIFORMS_LAYOUT extends StructLayout<infer V> ? V : never;
