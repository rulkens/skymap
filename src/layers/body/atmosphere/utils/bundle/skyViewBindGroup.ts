import type { Renderer } from '../../../../../@types/rendering/Renderer';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import type { AtmosphereBundle } from '../../@types/AtmosphereBundle';
import type { AtmosphereDef } from '../../@types/AtmosphereDef';
import { SKY_VIEW_LAYOUT } from '../../render/layouts/skyViewLayout';

/** Split out so `resizeSkyViewLuts` can rebind binding 5 to a resized `skyViewTex`. */
export function skyViewBindGroup(
  atmosphere: Renderer<AtmosphereDef>,
  bodyId: string,
  bundle: Omit<AtmosphereBundle, 'aerial' | 'skyViewBindGroup'>,
): GPUBindGroup {
  return atmosphere.device.createBindGroup({
    label: `atmosphere-skyview-bg-${bodyId}`,
    layout: bindGroupLayout(atmosphere.device, SKY_VIEW_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: bundle.scatteringBuffer } },
      { binding: 1, resource: { buffer: bundle.skyViewParamsBuffer } },
      { binding: 2, resource: bundle.transmittanceTex.createView() },
      { binding: 3, resource: bundle.multiScatterTex.createView() },
      { binding: 4, resource: atmosphere.resources.sampler },
      { binding: 5, resource: bundle.skyViewTex.createView() },
    ],
  });
}
