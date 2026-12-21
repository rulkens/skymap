import type { TexturedDiskBindGroupEntry } from '../@types/TexturedDiskBindGroupEntry';
import type { TexturedDiskViews } from '../@types/TexturedDiskViews';
import type { TexturedDiskRenderer } from '../@types/TexturedDiskRenderer';
import { bindGroupLayout } from '../../../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { UNIFORM_SLOT_STRIDE } from '../../../../../services/gpu/resources/uniformSlotStride';
import { TEXTURED_DISK_UNIFORM_LAYOUT } from '../data/texturedDiskUniformLayout';
import { sampler } from '../../../../../services/gpu/resources/sampler';
import { TEXTURED_DISK_LAYOUT } from '../render/layouts/texturedDiskLayout';

// Keyed by the uniform buffer, so it dies with the renderer; one entry per view slot.
const cache = new WeakMap<GPUBuffer, TexturedDiskBindGroupEntry[]>();

/** This view slot's `@group(0)`, or null until both the atlas and the hi-res view are bound. */
export function texturedDiskBindGroup(
  disks: TexturedDiskRenderer,
  views: TexturedDiskViews,
  viewSlot: number,
): GPUBindGroup | null {
  const { device, resources } = disks;
  const { uniforms } = resources;
  const { atlas, hiRes } = views;
  if (atlas === null || hiRes === null) return null;
  const entries = cache.get(uniforms) ?? [];
  cache.set(uniforms, entries);
  const hit = entries[viewSlot];
  if (hit !== undefined && hit.atlas === atlas && hit.hiRes === hiRes) return hit.group;
  const group = device.createBindGroup({
    label: `${uniforms.label}-bg-slot${viewSlot}`,
    layout: bindGroupLayout(device, TEXTURED_DISK_LAYOUT),
    entries: [
      { binding: 0, resource: {
          buffer: uniforms,
          offset: viewSlot * UNIFORM_SLOT_STRIDE,
          size: TEXTURED_DISK_UNIFORM_LAYOUT.size,
        },
      },
      { binding: 1, resource: atlas },
      { binding: 2, resource: resources.atlasSampler },
      { binding: 3, resource: hiRes },
      { binding: 4, resource: resources.hiResSampler },
    ],
  });
  entries[viewSlot] = { atlas, hiRes, group };
  return group;
}
