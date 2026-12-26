const SCALAR_FORMAT = { f32: 'float32', i32: 'sint32', u32: 'uint32' } as const;

/**
 * The format a WGSL input type fixes: `vec3<f32>` is `float32x3`, `u32` is `uint32`. The 32-bit
 * formats only; anything narrower (`unorm8x4`, `float16x2`) is not in the type and takes an
 * override.
 */
export function vertexFormatOf(type: string): GPUVertexFormat {
  const match = /^(?:vec([234])<(f32|i32|u32)>|(f32|i32|u32))$/.exec(type);
  if (!match) throw new Error(`vertexFormatOf: no vertex format for WGSL type '${type}'`);
  const scalar = SCALAR_FORMAT[(match[2] ?? match[3]) as keyof typeof SCALAR_FORMAT];
  return (match[1] ? `${scalar}x${match[1]}` : scalar) as GPUVertexFormat;
}
