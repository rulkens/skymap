import type { GpuOf } from '../../../@types/rendering/resources/GpuOf';
import type { ResourceSpec } from '../../../@types/rendering/resources/ResourceSpec';
import { createBodyMapLayers } from './createBodyMapLayers';
import { createBufferResource } from './createBufferResource';
import { createMeshBuffers } from './createMeshBuffers';
import { createTextureResource } from './createTextureResource';
import { createUniformRing } from './createUniformRing';
import { sampler } from './sampler';

/** The one place a `ResourceSpec` becomes a GPU object; a new kind is a compile error here. */
export function createResource<S extends ResourceSpec>(device: GPUDevice, spec: S): GpuOf<S>;
export function createResource(device: GPUDevice, spec: ResourceSpec): unknown {
  switch (spec.kind) {
    case 'uniformBuffer':
    case 'storageBuffer':
    case 'vertexBuffer':
      return createBufferResource(device, spec);
    case 'meshBuffers':
      return createMeshBuffers(device, spec);
    case 'sampler':
      return sampler(device, spec);
    case 'mapLayers':
      return createBodyMapLayers(device, spec);
    case 'texture':
      return createTextureResource(device, spec);
    case 'scratch':
      return new Float32Array(spec.bytes / 4);
    case 'registry':
      return new Map();
    case 'uniformRing':
      return createUniformRing(device, spec);
  }
}
