import type { BodyMapLayers } from './BodyMapLayers';
import type { MeshBuffers } from './MeshBuffers';
import type { RegistrySpec } from './RegistrySpec';
import type { ResourceSpec } from './ResourceSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. */
export type GpuOf<S extends ResourceSpec> =
  S extends RegistrySpec<infer V>
    ? Map<string, V>
    : S extends { kind: 'scratch' }
      ? Float32Array
      : S extends { kind: 'uniformRing' }
        ? GPUBuffer[]
        : S extends { kind: 'meshBuffers' }
          ? MeshBuffers
          : S extends { kind: 'sampler' }
            ? GPUSampler
            : S extends { kind: 'mapLayers' }
              ? BodyMapLayers
              : S extends { kind: 'texture' }
                ? GPUTexture
                : GPUBuffer;
