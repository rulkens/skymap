import type { GpuOf } from '../../../@types/rendering/resources/GpuOf';
import type { ResourceSpec } from '../../../@types/rendering/resources/ResourceSpec';
import { createBodyMapLayers } from './createBodyMapLayers';
import { createBufferResource } from './createBufferResource';
import { createBufferSlot } from './createBufferSlot';
import { createMeshBuffers } from './createMeshBuffers';
import { createTextureResource } from './createTextureResource';
import { createScratch } from './createScratch';
import { sampler } from './sampler';

/** The one place a `ResourceSpec` becomes a GPU object; a new kind is a compile error here. */
export function createResource<S extends ResourceSpec>(
  device: GPUDevice,
  spec: S,
  label: string,
): GpuOf<S>;
export function createResource(device: GPUDevice, spec: ResourceSpec, label: string): unknown {
  switch (spec.kind) {
    case 'uniformBuffer':
    case 'storageBuffer':
    case 'vertexBuffer':
    case 'indexBuffer':
      return 'resizable' in spec
        ? createBufferSlot(spec, label)
        : createBufferResource(device, spec, label);
    case 'readbackBuffer':
      return createBufferResource(device, spec, label);
    case 'meshBuffers':
      return createMeshBuffers(device, spec, label);
    case 'sampler':
      return sampler(device, spec);
    case 'mapLayers':
      return createBodyMapLayers(device, spec, label);
    case 'texture':
      return createTextureResource(device, spec, label);
    case 'keyed':
      return { spec, label, cache: new Map() };
    case 'scratch':
      return createScratch(spec);
    case 'registry':
      return new Map();
  }
}
