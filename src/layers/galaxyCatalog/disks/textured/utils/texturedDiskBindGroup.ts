import type { TexturedDiskBindGroupEntry } from '../@types/TexturedDiskBindGroupEntry';
import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { TEXTURED_DISK_LAYOUT } from '../render/layouts/texturedDiskLayout';

// Keyed by the slot's uniform buffer, so it dies with the renderer.
const cache = new WeakMap<GPUBuffer, TexturedDiskBindGroupEntry>();

/** This slot's `@group(0)`, or null until both the atlas and the hi-res view are bound. */
export function texturedDiskBindGroup(
  disks: TexturedDiskRenderer,
  uniforms: GPUBuffer,
): GPUBindGroup | null {
  const { device, resources } = disks;
  const atlas = resources.views.get('atlas');
  const hiRes = resources.views.get('hiRes');
  if (atlas === undefined || hiRes === undefined) return null;
  const hit = cache.get(uniforms);
  if (hit !== undefined && hit.atlas === atlas && hit.hiRes === hiRes) return hit.group;
  const group = device.createBindGroup({
    label: `${uniforms.label}-bg`,
    layout: bindGroupLayout(device, TEXTURED_DISK_LAYOUT),
    entries: [
      { binding: 0, resource: { buffer: uniforms } },
      { binding: 1, resource: atlas },
      { binding: 2, resource: resources.atlasSampler },
      { binding: 3, resource: hiRes },
      { binding: 4, resource: resources.hiResSampler },
    ],
  });
  cache.set(uniforms, { atlas, hiRes, group });
  return group;
}
