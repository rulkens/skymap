import type { BodyMapLayers } from './BodyMapLayers';
import type { DynamicBuffer } from './DynamicBuffer';
import type { MeshBuffers } from './MeshBuffers';
import type { ResourceSpec } from './ResourceSpec';
import type { ScratchSpec } from './ScratchSpec';

/** What a `ResourceSpec` becomes on the GPU, by its `kind`. */
export type GpuOf<S extends ResourceSpec> =
  S extends ScratchSpec<infer T>
    ? T
    : S extends { kind: 'meshBuffers' }
      ? MeshBuffers
      : S extends { kind: 'sampler' }
        ? GPUSampler
        : S extends { kind: 'mapLayers' }
          ? BodyMapLayers
          : S extends { kind: 'texture' }
            ? GPUTexture
            : S extends { kind: 'dynamicBuffer' }
              ? DynamicBuffer
              : GPUBuffer;
