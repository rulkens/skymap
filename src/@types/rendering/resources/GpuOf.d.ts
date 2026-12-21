import type { BodyMapLayers } from './BodyMapLayers';
import type { BufferSlot } from './BufferSlot';
import type { Keyed } from './Keyed';
import type { KeyedSpec } from './KeyedSpec';
import type { MeshBuffers } from './MeshBuffers';
import type { MeshBuffersSpec } from './MeshBuffersSpec';
import type { RegistrySpec } from './RegistrySpec';
import type { ResourceSpec } from './ResourceSpec';
import type { ScratchSpec } from './ScratchSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. */
export type GpuOf<S extends ResourceSpec> =
  S extends RegistrySpec<infer K, infer V>
    ? Map<K, V>
    : S extends ScratchSpec<{ readonly floats: number }>
      ? Float32Array
      : S extends ScratchSpec<{ readonly u32s: number }>
        ? Uint32Array
        : S extends ScratchSpec<{ readonly bytes: number }>
          ? ArrayBuffer
          : S extends MeshBuffersSpec<infer M>
            ? MeshBuffers<M>
            : S extends { readonly resizable: true }
              ? BufferSlot
              : S extends KeyedSpec<infer R, infer A>
                ? Keyed<R, A>
                : S extends { kind: 'sampler' }
                  ? GPUSampler
                  : S extends { kind: 'mapLayers' }
                    ? BodyMapLayers
                    : S extends { kind: 'texture' }
                      ? GPUTexture
                      : GPUBuffer;
