import type { StructLayout } from '../../../../../../packages/shared/src/@types/rendering/pipelines/StructLayout';
import type { CONTACT_SHADOW_UNIFORMS } from '../data/contactShadowUniforms.constants';

/** `ContactShadowUniforms`' fields: the decal box's two matrices. */
export type ContactShadowUniformValues =
  typeof CONTACT_SHADOW_UNIFORMS extends StructLayout<infer V> ? V : never;
