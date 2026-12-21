import FRAGMENT from '../../../../../services/gpu/shaders/milkyWay/field/fieldSplat/fragment.wesl?static';

/** `FieldUniforms`' layout, computed from the shader the GPU compiles. One struct serves the field header and every HII tier's header. */
export const FIELD_UNIFORMS = FRAGMENT.structs.FieldUniforms.uniform;
