import type { BindingResource } from '../../../@types/rendering/pipelines/BindingResource';
import type { NamedBindGroupLayout } from '../../../@types/rendering/pipelines/NamedBindGroupLayout';
import type { WeslBindingKind } from '../../../@types/rendering/pipelines/WeslBindingKind';
import type { BindableResource } from '../../../@types/rendering/pipelines/BindableResource';
import type { BindGroupCacheNode } from '../../../@types/rendering/pipelines/BindGroupCacheNode';
import { bindGroupLayout } from './bindGroupLayout';

const roots = new WeakMap<object, BindGroupCacheNode>();
const node = (): BindGroupCacheNode => ({ next: new WeakMap() });
// The trie key for a vacant binding (`null`), which is no object of its own.
const VACANT = {};

function entryOf(resource: BindableResource, binding: number): GPUBindGroupEntry {
  if ('createView' in resource) return { binding, resource: resource.createView() };
  if ('usage' in resource && 'size' in resource) return { binding, resource: { buffer: resource } };
  return { binding, resource };
}

/**
 * The bind group for a shader-generated layout, resources keyed by the WGSL variable they feed:
 * `bindGroup(device, EARTH_LAYOUT, { uniforms, earthSampler, ... })`. A missing, extra or
 * wrong-kind resource is a type error. One group is made per exact set of resources and reused
 * after, so a draw allocates no group per frame; a texture binds its default view. A resource
 * that is replaced (a resized target, a regrown buffer) is a new key, so a stale group is never
 * returned. Pass a stable view (`texture2dArrayView`, `textureView`), never one made per call.
 */
export function bindGroup<V extends { readonly [name: string]: WeslBindingKind }>(
  device: GPUDevice,
  layout: NamedBindGroupLayout<V>,
  resources: { readonly [K in keyof V]: BindingResource<V[K]> },
): GPUBindGroup {
  const byName = resources as Record<string, BindableResource>;
  const ordered = layout.order.map((name) => byName[name]!);
  let at: BindGroupCacheNode = roots.get(layout) ?? node();
  roots.set(layout, at);
  for (const resource of ordered) {
    const key = resource ?? VACANT;
    const child: BindGroupCacheNode = at.next.get(key) ?? node();
    at.next.set(key, child);
    at = child;
  }
  at.group ??= device.createBindGroup({
    label: layout.label,
    layout: bindGroupLayout(device, layout),
    entries: ordered.map((resource, i) => entryOf(resource, layout.entries[i]!.binding)),
  });
  return at.group;
}
