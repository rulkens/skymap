import type { VolumeFieldGpu } from '../@types/VolumeFieldGpu';

/** Free what a field owns: its volume (handed over at upload), palette LUT and two buffers. */
export function destroyVolumeField(field: VolumeFieldGpu): void {
  field.volume.texture.destroy();
  field.paletteTexture.destroy();
  field.uniformBuffer.destroy();
  field.fadeBuffer.destroy();
}
