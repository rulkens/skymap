import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereBundle } from '../../@types/AtmosphereBundle';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { SHELL_LAYOUT } from '../../render/layouts/shellLayout';

/** Over the depth view the current draw hands in; `ringTexture: null` binds the placeholder. */
export function shellBindGroup(
  atmosphere: Renderer<AtmosphereDef>,
  label: string,
  bundle: AtmosphereBundle,
  uniformBuffer: GPUBuffer,
  depthFrameBuffer: GPUBuffer,
  depthView: GPUTextureView,
): GPUBindGroup {
  const { device, resources } = atmosphere;
  return device.createBindGroup({
    label,
    layout: bindGroupLayout(device, SHELL_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: uniformBuffer } },
      { binding: 1, resource: resources.sampler },
      { binding: 2, resource: bundle.skyViewTex.createView() },
      { binding: 3, resource: bundle.transmittanceTex.createView() },
      { binding: 4, resource: (bundle.ringTexture ?? resources.placeholderRing).createView() },
      { binding: 5, resource: depthView },
      { binding: 6, resource: { buffer: depthFrameBuffer } },
    ],
  });
}
