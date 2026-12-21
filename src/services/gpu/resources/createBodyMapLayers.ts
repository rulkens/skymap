import type { TextureKind } from '../../../@types/data/TextureKind';
import type { BodyMapLayers } from '../../../@types/rendering/resources/BodyMapLayers';
import type { MapLayersSpec } from '../../../@types/rendering/resources/MapLayersSpec';
import { bindGroupLayout } from '../../../../packages/shared/src/services/gpu/pipelines/bindGroupLayout';
import { bodyTextureFormat } from '../../../utils/bodyTextures/bodyTextureFormat';
import { sampler } from './sampler';

/** Every kind starts as its 1x1 placeholder, so a bind group is always buildable and the fragment stays branch-free. */
export function createBodyMapLayers(device: GPUDevice, spec: MapLayersSpec): BodyMapLayers {
  const placeholders = new Map<TextureKind, GPUTexture>();
  for (const [kind, row] of Object.entries(spec.maps) as [
    TextureKind,
    { placeholder: readonly number[] },
  ][]) {
    const texture = device.createTexture({
      label: `${spec.label}-placeholder-${kind}`,
      size: [1, 1, 1],
      format: bodyTextureFormat(kind),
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
