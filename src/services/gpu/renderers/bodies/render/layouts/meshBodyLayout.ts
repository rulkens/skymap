import { bindGroupLayoutSpec } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayoutSpec';
import { bufferEntry } from '../../../../../../../packages/shared/src/services/gpu/pipelines/bufferEntry';
import { MESH_TEXTURE_SLOTS } from '../../../../../../data/mesh/meshTextureSlots';
import { MESH_PROBE_BINDING } from '../../data/meshProbeBinding.constants';

// Group 0 holds what a body owns, group 1 what the renderer owns. Binding 1 of group 0 is
// vacant: the sampler lives in group 1, and renumbering the texture bindings would desync this
// layout from `MESH_TEXTURE_SLOTS`, which the shader's decorations mirror by hand.
export const MESH_BODY_LAYOUT = bindGroupLayoutSpec('meshBody-body-bgl', [
  // The vertex stage reads mvp + model; the fragment reads the rest.
  bufferEntry(0, GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, 'uniform'),
  ...MESH_TEXTURE_SLOTS.map((slot) => ({
    binding: slot.binding,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float' as const },
  })),
  {
    binding: MESH_PROBE_BINDING,
    visibility: GPUShaderStage.FRAGMENT,
    texture: { sampleType: 'float', viewDimension: 'cube' },
  },
]);
