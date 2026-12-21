import type { BufferSlotSpec } from '../../../../@types/rendering/resources/BufferSlotSpec';
import type { UniformBufferSpec } from '../../../../@types/rendering/resources/UniformBufferSpec';

/** One loaded catalog's GPU objects, made together on its first upload and released together at unload. */
export type GalaxyCatalogRecord = {
  /** The baked interleaved points; `POINT_STRIDE` bytes per galaxy, so the count is its size over that. */
  vertex: BufferSlotSpec;
  /** One 16-byte FadeUniforms slot per view slot (a capture sweep draws several views before one submit). */
  fade: UniformBufferSpec;
  /** SourceUniforms, constant per source, written once at upload. */
  source: UniformBufferSpec;
};
