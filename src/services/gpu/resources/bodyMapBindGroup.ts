import type { MapLayerKind } from '../../../@types/rendering/resources/MapLayerKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';

/**
 * The bind group over `layers`' current textures. Rebuilt only when a setter swapped a
 * texture (or `uniforms` changed), so a steady frame allocates nothing and a swap can never
 * leave a group holding a destroyed texture.
 */
export function bodyMapBindGroup(
  device: GPUDevice,
  layers: BodyMapLayers,
  uniforms: GPUBuffer,
): GPUBindGroup {
  const rows = Object.entries(layers.spec.maps) as [MapLayerKind, { binding: number }][];
  const textures = rows.map(
    ([kind]) => layers.committed.get(kind) ?? layers.placeholders.get(kind)!,
  );
  const cached = layers.bindGroup;
  if (
    cached !== null &&
    cached.uniforms === uniforms &&
    cached.textures.every((texture, i) => texture === textures[i])
  ) {
    return cached.group;
  }
  const group = device.createBindGroup({
    label: `${layers.spec.label}-bg`,
    layout: layers.layout,
    entries: [
      { binding: 0, resource: { buffer: uniforms } },
      { binding: 1, resource: layers.sampler },
      ...rows.map(([, row], i) => ({ binding: row.binding, resource: textures[i]!.createView() })),
    ],
  });
  layers.bindGroup = { uniforms, textures, group };
  return group;
}
