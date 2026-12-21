import FRAGMENT from '../../../../../services/gpu/shaders/bodies/cloudShell/fragment.wesl?static';

/** `CloudShellUniforms`' layout, computed from the shader the GPU compiles. */
export const CLOUD_SHELL_UNIFORMS = FRAGMENT.structs.CloudShellUniforms.uniform;
