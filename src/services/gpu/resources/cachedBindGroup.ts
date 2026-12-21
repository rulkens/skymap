import type { BindGroupLayoutSpec } from '../../../../packages/shared/src/@types/rendering/pipelines/BindGroupLayoutSpec';
import type { BindableResource } from '../../../@types/rendering/resources/BindableResource';
import type { BindGroupCacheNode } from '../../../@types/rendering/resources/BindGroupCacheNode';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';

const roots = new WeakMap<BindGroupLayoutSpec, BindGroupCacheNode>();
const node = (): BindGroupCacheNode => ({ next: new WeakMap() });
// The trie key for a vacant binding (`null`), which is no object of its own.
const VACANT = {};

function entryOf(resource: BindableResource, binding: number): GPUBindGroupEntry {
  if ('createView' in resource) return { binding, resource: resource.createView() };
  if ('usage' in resource && 'size' in resource) return { binding, resource: { buffer: resource } };
  return { binding, resource };
}

/**
 * The bind group for `layout` over `resources` (resource i fills the layout's i-th entry, so a
 * layout with gaps in its binding numbers is fine), made on the first
 * call for that exact set and reused after, so a draw allocates no group per frame. A texture
 * binds its default view. A resource that is replaced (a resized target, a regrown buffer) is a new key, so the stale group
 * is never returned. Pass a stable view (`texture2dArrayView`, `textureView`), never one made per call.
 */
export function cachedBindGroup(
  device: GPUDevice,
  layout: BindGroupLayoutSpec,
  ...resources: readonly BindableResource[]
): GPUBindGroup {
  if (resources.length !== layout.entries.length) {
    throw new Error(
      `cachedBindGroup '${layout.label}': ${resources.length} resources for ${layout.entries.length} entries`,
    );
  }
  let at: BindGroupCacheNode = roots.get(layout) ?? node();
  roots.set(layout, at);
  for (const resource of resources) {
    const key = resource ?? VACANT;
    const child: BindGroupCacheNode = at.next.get(key) ?? node();
    at.next.set(key, child);
    at = child;
  }
  at.group ??= device.createBindGroup({
    label: layout.label,
    layout: bindGroupLayout(device, layout),
    entries: resources.map((resource, i) => entryOf(resource, layout.entries[i]!.binding)),
  });
  return at.group;
}
