import type { GrowableBufferSpec } from './GrowableBufferSpec';
import type { KeyedSpec } from './KeyedSpec';
import type { DynamicBufferSpec } from './DynamicBufferSpec';
import type { MapLayersSpec } from './MapLayersSpec';
import type { MeshBuffersSpec } from './MeshBuffersSpec';
import type { ReadbackBufferSpec } from './ReadbackBufferSpec';
import type { RegistrySpec } from './RegistrySpec';
import type { SamplerSpec } from './SamplerSpec';
import type { StateSpec } from './StateSpec';
import type { ScratchSpec } from './ScratchSpec';
import type { StorageBufferSpec } from './StorageBufferSpec';
import type { TextureSpec } from './TextureSpec';
import type { UniformBufferSpec } from './UniformBufferSpec';
import type { UniformRingSpec } from './UniformRingSpec';
import type { VertexBufferSpec } from './VertexBufferSpec';

/** Every GPU resource a renderer can declare. Closed: a new kind needs a materialiser and a `GpuOf` row. */
export type ResourceSpec =
  | UniformBufferSpec
  | StorageBufferSpec
  | VertexBufferSpec
  | ReadbackBufferSpec
  | MeshBuffersSpec
  | SamplerSpec
  | MapLayersSpec
  | TextureSpec
  | StateSpec
  | KeyedSpec
  | GrowableBufferSpec
  | RegistrySpec
  | DynamicBufferSpec
  | UniformRingSpec
  | ScratchSpec;
