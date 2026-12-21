import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereBundle } from '../../@types/AtmosphereBundle';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { AERIAL_BAKE_LAYOUT } from '../../render/layouts/aerialBakeLayout';

// Binding 5 is the SHELL's uniform buffer, the same record the apply binds at binding 0:
// bake and apply must unproject identical rays or the volume is sampled along a ray it was
// never marched down.
export function aerialBakeGroup(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  bundle: Omit<AtmosphereBundle, 'aerial' | 'skyViewBindGroup'>,
): GPUBindGroup {
  const { device, resources } = atmosphere;
  return device.createBindGroup({
    label: `atmosphere-froxel-bg-${bodyId}`,
    layout: bindGroupLayout(device, AERIAL_BAKE_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: bundle.scatteringBuffer } },
      { binding: 1, resource: { buffer: bundle.skyViewParamsBuffer } },
      { binding: 2, resource: bundle.transmittanceTex.createView() },
      { binding: 3, resource: bundle.multiScatterTex.createView() },
      { binding: 4, resource: resources.sampler },
      { binding: 5, resource: { buffer: bundle.shellUniformBuffer } },
      { binding: 6, resource: resources.froxelInScatter.createView() },
      { binding: 7, resource: resources.froxelTransmittance.createView() },
    ],
  });
}
