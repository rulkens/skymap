import type { MapLayerKind } from '../../../@types/rendering/resources/MapLayerKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import { cachedBindGroup } from './cachedBindGroup';

/**
 * The bind group over `layers`' current textures: a steady frame allocates nothing, and a setter
 * that swaps a texture makes a new group, so none ever holds a destroyed texture.
 */
export function bodyMapBindGroup(
  device: GPUDevice,
  layers: BodyMapLayers,
  uniforms: GPUBuffer,
): GPUBindGroup {
  // Positional: a layout that skips an index leaves that slot null (vacant).
  const bound: (GPUBuffer | GPUSampler | GPUTexture | null)[] = [uniforms, layers.sampler];
  for (const [kind, row] of Object.entries(layers.spec.maps) as [
    MapLayerKind,
    { binding: number },
  ][]) {
    while (bound.length <= row.binding) bound.push(null);
    bound[row.binding] = layers.committed.get(kind) ?? layers.placeholders.get(kind)!;
  }
  return cachedBindGroup(device, layers.spec.layout, ...bound);
}
