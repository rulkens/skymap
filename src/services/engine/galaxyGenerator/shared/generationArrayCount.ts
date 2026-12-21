import { GENERATION_UNIFORMS } from './generationUniformsLayout';

/** Element count of one of `GenUniforms`' fixed-size arrays (`armTable` counts vec4s, 4 per arm). */
export function generationArrayCount(name: string): number {
  const field = GENERATION_UNIFORMS.fields[name];
  if (field?.kind !== 'array') throw new Error(`GenUniforms.${name} is not an array`);
  return field.count;
}
