import type { BodyMapLayers } from './BodyMapLayers';
import type { MeshBuffers } from './MeshBuffers';
import type { ResourceSpec } from './ResourceSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. */
export type GpuOf<S extends ResourceSpec> = S extends { kind: 'state'; init: () => infer T }
  ? T
  : S extends { kind: 'meshBuffers' }
    ? MeshBuffers
    : S extends { kind: 'sampler' }
      ? GPUSampler
      : S extends { kind: 'mapLayers' }
        ? BodyMapLayers
        : S extends { kind: 'texture' }
          ? GPUTexture
          : GPUBuffer;
