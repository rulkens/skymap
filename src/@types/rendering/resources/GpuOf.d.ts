import type { BodyMapLayers } from './BodyMapLayers';
import type { GrowableBuffer } from './GrowableBuffer';
import type { KeyedSpec } from './KeyedSpec';
import type { Keyed } from './Keyed';
import type { MeshBuffers } from './MeshBuffers';
import type { RegistrySpec } from './RegistrySpec';
import type { ResourceSpec } from './ResourceSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. */
export type GpuOf<S extends ResourceSpec> = S extends { kind: 'state'; init: () => infer T }
  ? T
  : S extends RegistrySpec<infer K, infer V>
    ? Map<K, V>
    : S extends { kind: 'meshBuffers' }
      ? MeshBuffers
      : S extends { kind: 'growableBuffer' }
        ? GrowableBuffer
        : S extends KeyedSpec<infer R>
          ? Keyed<R>
          : S extends { kind: 'sampler' }
            ? GPUSampler
            : S extends { kind: 'mapLayers' }
              ? BodyMapLayers
              : S extends { kind: 'texture' }
                ? GPUTexture
                : GPUBuffer;
