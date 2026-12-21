import type { MapLayerKind } from '../../../@types/rendering/resources/MapLayerKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import type { MapLayersSpec } from '../../../@types/rendering/resources/MapLayersSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { mapLayerFormat } from '../../../utils/bodyTextures/mapLayerFormat';
import { sampler } from './sampler';

/** Every kind starts as its 1x1 placeholder, so a bind group is always buildable and the fragment stays branch-free. */
export function createBodyMapLayers(device: GPUDevice, spec: MapLayersSpec): BodyMapLayers {
  const placeholders = new Map<MapLayerKind, GPUTexture>();
  for (const [kind, row] of Object.entries(spec.maps) as [
    MapLayerKind,
    { placeholder: readonly number[] },
  ][]) {
    const texture = device.createTexture({
      label: `${spec.label}-placeholder-${kind}`,
      size: [1, 1, 1],
      format: mapLayerFormat(kind),
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST,
    });
    device.queue.writeTexture(
      { texture },
      new Uint8Array(row.placeholder),
      { bytesPerRow: row.placeholder.length, rowsPerImage: 1 },
      [1, 1, 1],
    );
    placeholders.set(kind, texture);
  }
  return {
    spec,
    layout: bindGroupLayout(device, spec.layout),
    sampler: sampler(device, spec.sampler),
    placeholders,
    committed: new Map(),
    bindGroup: null,
  };
}
