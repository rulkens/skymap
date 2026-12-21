import VERTEX from '../../../../shaders/bodies/contactShadow/vertex.wesl?static';

/** `ContactShadowUniforms`' layout, computed from the shader the GPU compiles. */
export const CONTACT_SHADOW_UNIFORMS = VERTEX.structs.ContactShadowUniforms.uniform;
