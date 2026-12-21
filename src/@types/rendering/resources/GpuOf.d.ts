import type { BodyMapLayers } from './BodyMapLayers';
import type { BufferSlot } from './BufferSlot';
import type { Keyed } from './Keyed';
import type { KeyedSpec } from './KeyedSpec';
import type { MeshBuffers } from './MeshBuffers';
import type { RegistrySpec } from './RegistrySpec';
import type { ResourceSpec } from './ResourceSpec';
import type { ScratchSpec } from './ScratchSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. `state` and `registry` are being retired: see the open users in the wave-3c report. */
export type GpuOf<S extends ResourceSpec> = S extends { kind: 'state'; init: () => infer T }
  ? T
  : S extends RegistrySpec<infer K, infer V>
    ? Map<K, V>
    : S extends ScratchSpec<{ readonly floats: number }>
      ? Float32Array
      : S extends ScratchSpec<{ readonly bytes: number }>
        ? ArrayBuffer
        : S extends { kind: 'meshBuffers' }
          ? MeshBuffers
          : S extends { kind: 'bufferSlot' }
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
