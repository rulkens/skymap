import type { MapLayerKind } from '../../../@types/rendering/resources/MapLayerKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import { bindGroup } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroup';

/**
 * The bind group over `layers`' current textures: a steady frame allocates nothing, and a setter
 * that swaps a texture makes a new group, so none ever holds a destroyed texture.
 */
export function bodyMapBindGroup(
  device: GPUDevice,
  layers: BodyMapLayers,
  uniforms: GPUBuffer,
): GPUBindGroup {
  const byBinding = new Map<number, GPUBuffer | GPUSampler | GPUTexture>([
    [0, uniforms],
    [1, layers.sampler],
  ]);
  for (const [kind, row] of Object.entries(layers.spec.maps) as [
    MapLayerKind,
    { binding: number },
  ][]) {
    byBinding.set(row.binding, layers.committed.get(kind) ?? layers.placeholders.get(kind)!);
  }
  const { order, vars } = layers.spec.layout;
  return bindGroup(
    device,
    layers.spec.layout,
    Object.fromEntries(order.map((name) => [name, byBinding.get(vars[name]!.binding)!])),
  );
}
