import type { DynamicBufferSpec } from './DynamicBufferSpec';
import type { MapLayersSpec } from './MapLayersSpec';
import type { MeshBuffersSpec } from './MeshBuffersSpec';
import type { SamplerSpec } from './SamplerSpec';
import type { ScratchSpec } from './ScratchSpec';
import type { StorageBufferSpec } from './StorageBufferSpec';
import type { TextureSpec } from './TextureSpec';
import type { UniformBufferSpec } from './UniformBufferSpec';
import type { VertexBufferSpec } from './VertexBufferSpec';

/** Every GPU resource a renderer can declare. Closed: a new kind needs a materialiser and a `GpuOf` row. */
export type ResourceSpec =
  | UniformBufferSpec
  | StorageBufferSpec
  | VertexBufferSpec
  | MeshBuffersSpec
  | SamplerSpec
  | MapLayersSpec
  | TextureSpec
  | DynamicBufferSpec
  | ScratchSpec;
