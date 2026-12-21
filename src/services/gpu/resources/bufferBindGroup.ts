import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';

// buffer -> layout spec -> "offset:size" -> group: derived purely from the buffer, so it dies with it.
const cache = new WeakMap<GPUBuffer, Map<BindGroupLayoutSpec, Map<string, GPUBindGroup>>>();

/**
 * The bind group exposing `buffer` (or `size` bytes of it from `offset`) at binding 0 of `layout`,
 * built once. Gives a renderer one group per buffer slice without holding a group in its resources.
 */
export function bufferBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  buffer: GPUBuffer,
  offset = 0,
  size?: number,
): GPUBindGroup {
  let byLayout = cache.get(buffer);
  if (!byLayout) cache.set(buffer, (byLayout = new Map()));
  let byRange = byLayout.get(layout);
  if (!byRange) byLayout.set(layout, (byRange = new Map()));
  const key = `${offset}:${size ?? ''}`;
  let group = byRange.get(key);
  if (!group) {
    group = device.createBindGroup({
      label: `${layout.label}-bg`,
      layout: bindGroupLayout(device, layout),
      entries: [
        {
          binding: 0,
          resource: size === undefined ? { buffer, offset } : { buffer, offset, size },
        },
      ],
    });
    byRange.set(key, group);
  }
  return group;
}
