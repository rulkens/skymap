import type { VolumeFieldRenderer } from '../@types/VolumeFieldRenderer';
import { VOLUME_REGION_UNIFORMS } from '../data/volumeRegionUniforms';
import { gpuBuffer } from '../../../resources/gpuBuffer';

/**
 * Bind `texture` as `id`'s detail region, kept across `uploadVolumeField`; null drops it. Borrowed:
 * only its view is held, and the region host, the one caller, passes null before it destroys it.
 */
export function attachVolumeRegion(
  renderer: VolumeFieldRenderer,
  id: string,
  texture: GPUTexture | null,
): void {
  const { regions } = renderer.resources;
  const existing = regions.get(id);
  if (texture === null) {
    existing?.uniformBuffer.destroy();
    regions.delete(id);
    return;
  }
  const uniformBuffer =
    existing?.uniformBuffer ??
    gpuBuffer(
      renderer.device,
      `density-region-uniform-${id}`,
      GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
      VOLUME_REGION_UNIFORMS.size,
    );
  regions.set(id, { uniformBuffer, view: texture.createView() });
}
