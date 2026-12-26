import type { UniformValues } from '../../../../@types/rendering/UniformValues';
import type { CLOUD_SHELL_UNIFORMS } from '../render/uniforms/cloudShellUniforms';

/** `CloudShellUniforms`' fields, named as the shader names them. */
export type CloudShellUniformValues = UniformValues<typeof CLOUD_SHELL_UNIFORMS>;
