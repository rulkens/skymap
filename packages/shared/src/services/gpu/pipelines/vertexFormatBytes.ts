/** Bytes a vertex format occupies: `float32x3` 12, `unorm8x4` 4, `float16x2` 4. */
export function vertexFormatBytes(format: GPUVertexFormat): number {
  if (format.startsWith('unorm10-10-10-2')) return 4;
  const match = /^[a-z]+(\d+)(?:x(\d))?/.exec(format);
  if (!match) throw new Error(`vertexFormatBytes: unknown vertex format '${format}'`);
  return (Number(match[1]) * Number(match[2] ?? 1)) / 8;
}
