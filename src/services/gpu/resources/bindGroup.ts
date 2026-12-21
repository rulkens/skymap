import type { BindingResource } from '../../../../packages/shared/src/@types/rendering/pipelines/BindingResource';
import type { NamedBindGroupLayout } from '../../../../packages/shared/src/@types/rendering/pipelines/NamedBindGroupLayout';
import type { WeslBindingKind } from '../../../../packages/shared/src/@types/rendering/pipelines/WeslBindingKind';
import type { BindableResource } from '../../../@types/rendering/resources/BindableResource';
import { cachedBindGroup } from './cachedBindGroup';

/**
 * The bind group for a shader-generated layout, resources keyed by the WGSL variable they feed:
 * `bindGroup(device, EARTH_LAYOUT, { uniforms, earthSampler, ... })`. A missing, extra or
 * wrong-kind resource is a type error. Cached like `cachedBindGroup`, which it calls in binding order.
 */
export function bindGroup<V extends { readonly [name: string]: WeslBindingKind }>(
  device: GPUDevice,
  layout: NamedBindGroupLayout<V>,
  resources: { readonly [K in keyof V]: BindingResource<V[K]> },
): GPUBindGroup {
  const byName = resources as Record<string, BindableResource>;
  return cachedBindGroup(device, layout, ...layout.order.map((name) => byName[name]!));
}
