import type { UniformValues } from '../../@types/UniformValues';
import type { CLOUD_SHELL_UNIFORMS } from '../data/cloudShellUniforms.constants';

/** `CloudShellUniforms`' fields, named as the shader names them. */
export type CloudShellUniformValues = UniformValues<typeof CLOUD_SHELL_UNIFORMS>;
