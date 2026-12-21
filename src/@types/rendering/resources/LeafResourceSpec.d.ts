import type { IndexBufferSpec } from './IndexBufferSpec';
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

/** Every resource kind but `keyed`: what a `keyed` `make` may return, so keyed specs never nest and the types never loop. */
export type LeafResourceSpec =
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
  | ScratchSpec;
