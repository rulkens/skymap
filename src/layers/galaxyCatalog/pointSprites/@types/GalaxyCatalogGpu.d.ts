/** One loaded catalog's GPU objects, created together at upload and destroyed together at unload. */
export type GalaxyCatalogGpu = {
  readonly vertexBuffer: GPUBuffer;
  readonly count: number;
  /** One 16-byte FadeUniforms buffer per view slot (a capture sweep draws several views before one submit). */
  readonly fade: readonly GPUBuffer[];
  /** SourceUniforms, constant per source, written once at upload. */
  readonly sourceBuffer: GPUBuffer;
};
