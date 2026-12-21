import type { IndexBufferSpec } from './IndexBufferSpec';
import type { KeyedSpec } from './KeyedSpec';
import type { ResourceSpecRecord } from './ResourceSpecRecord';
import type { MapLayersSpec } from './MapLayersSpec';
import type { MeshBuffersSpec } from './MeshBuffersSpec';
import type { ReadbackBufferSpec } from './ReadbackBufferSpec';
import type { ResizableBufferSpec } from './ResizableBufferSpec';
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
  | IndexBufferSpec
  | ReadbackBufferSpec
  | MeshBuffersSpec
  | SamplerSpec
  | TextureSpec
  | MapLayersSpec
  | ResizableBufferSpec
  | KeyedSpec<ResourceSpecRecord, never>
  | ScratchSpec;
